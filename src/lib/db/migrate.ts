import type Database from "better-sqlite3";
import { DEFAULT_CARD_FEE_PERCENT } from "@/lib/cash-accounts";
import { todayISO } from "@/lib/dates";
import { inferStockCategory } from "@/lib/stock-categories";

function backfillStockEntryDates(db: Database.Database) {
  const stockExists = db
    .prepare(`SELECT 1 FROM sqlite_master WHERE type='table' AND name='stock_items'`)
    .get();
  if (!stockExists) {
    return;
  }
  const stockCols = db.prepare(`PRAGMA table_info(stock_items)`).all() as { name: string }[];
  if (!stockCols.some((c) => c.name === "entry_date")) {
    return;
  }
  const today = todayISO();
  db.prepare(
    `UPDATE stock_items SET entry_date = COALESCE(
      NULLIF(trim(entry_date), ''),
      substr(created_at, 1, 10),
      ?
    ) WHERE entry_date IS NULL OR trim(entry_date) = ''`,
  ).run(today);
}

function migrateStockItemsStatusCheck(db: Database.Database) {
  const stockNewExists = db
    .prepare(`SELECT 1 as x FROM sqlite_master WHERE type='table' AND name='stock_items_new'`)
    .get() as { x: number } | undefined;
  const stockItemsExists = db
    .prepare(`SELECT 1 as x FROM sqlite_master WHERE type='table' AND name='stock_items'`)
    .get() as { x: number } | undefined;
  const stockSql = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='stock_items'`)
    .get() as { sql: string } | undefined;

  if (stockSql?.sql?.includes("'defective'")) {
    if (stockNewExists) {
      db.exec(`DROP TABLE IF EXISTS stock_items_new`);
    }
    return;
  }

  if (stockNewExists && !stockItemsExists) {
    db.exec(`PRAGMA foreign_keys = OFF`);
    db.exec(`ALTER TABLE stock_items_new RENAME TO stock_items`);
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_stock_status ON stock_items(status);
      CREATE INDEX IF NOT EXISTS idx_stock_code ON stock_items(code);
      CREATE INDEX IF NOT EXISTS idx_stock_entry ON stock_items(entry_date);
      CREATE INDEX IF NOT EXISTS idx_stock_category ON stock_items(category);
    `);
    db.exec(`PRAGMA foreign_keys = ON`);
    return;
  }

  if (stockNewExists && stockItemsExists) {
    db.exec(`DROP TABLE stock_items_new`);
  }

  if (!stockItemsExists) {
    return;
  }

  backfillStockEntryDates(db);
  const today = todayISO();
  db.exec(`PRAGMA foreign_keys = OFF`);
  db.exec(`
    CREATE TABLE stock_items_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      category TEXT,
      order_number TEXT,
      supplier TEXT,
      purchase_price REAL NOT NULL,
      sale_price REAL NOT NULL,
      entry_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available'
        CHECK (status IN ('available', 'sold', 'defective')),
      sale_id INTEGER REFERENCES sales(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO stock_items_new (
      id, code, description, category, order_number, supplier,
      purchase_price, sale_price, entry_date, status, sale_id, created_at
    )
    SELECT
      id, code, description, category, order_number, supplier,
      purchase_price, sale_price,
      COALESCE(NULLIF(trim(entry_date), ''), substr(created_at, 1, 10), '${today}'),
      status, sale_id, created_at
    FROM stock_items;
    DROP TABLE stock_items;
    ALTER TABLE stock_items_new RENAME TO stock_items;
    CREATE INDEX IF NOT EXISTS idx_stock_status ON stock_items(status);
    CREATE INDEX IF NOT EXISTS idx_stock_code ON stock_items(code);
    CREATE INDEX IF NOT EXISTS idx_stock_entry ON stock_items(entry_date);
    CREATE INDEX IF NOT EXISTS idx_stock_category ON stock_items(category);
  `);
  db.exec(`PRAGMA foreign_keys = ON`);
}

export function migrateDatabase(db: Database.Database) {
  const salesSql = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='sales'`)
    .get() as { sql: string } | undefined;

  if (!salesSql?.sql.includes("'combinado'")) {
    db.exec(`PRAGMA foreign_keys = OFF`);
    db.exec(`
      CREATE TABLE sales_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL REFERENCES customers(id),
        sale_date TEXT NOT NULL,
        modality TEXT NOT NULL CHECK (modality IN ('avista', 'parcelado', 'cartao', 'combinado')),
        card_installments INTEGER,
        card_settlement TEXT CHECK (card_settlement IN ('monthly', 'anticipated')),
        anticipation_fee_percent REAL,
        combinado_monthly_amount REAL,
        gross_total REAL NOT NULL,
        net_total REAL NOT NULL,
        installment_count INTEGER,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
        cancelled_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO sales_new (
        id, customer_id, sale_date, modality, card_installments, card_settlement,
        anticipation_fee_percent, combinado_monthly_amount, gross_total, net_total,
        installment_count, status, cancelled_at, created_at
      )
      SELECT
        id, customer_id, sale_date, modality, card_installments, card_settlement,
        anticipation_fee_percent, NULL, gross_total, net_total,
        installment_count, status, cancelled_at, created_at
      FROM sales;
      DROP TABLE sales;
      ALTER TABLE sales_new RENAME TO sales;
      CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);
      CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);
    `);
    db.exec(`PRAGMA foreign_keys = ON`);
  } else {
    const cols = db.prepare(`PRAGMA table_info(sales)`).all() as { name: string }[];
    if (!cols.some((c) => c.name === "combinado_monthly_amount")) {
      db.exec(`ALTER TABLE sales ADD COLUMN combinado_monthly_amount REAL`);
    }
  }

  const stockCols = db.prepare(`PRAGMA table_info(stock_items)`).all() as { name: string }[];
  if (!stockCols.some((c) => c.name === "entry_date")) {
    const today = todayISO();
    db.exec(`ALTER TABLE stock_items ADD COLUMN entry_date TEXT`);
    db.prepare(`UPDATE stock_items SET entry_date = ? WHERE entry_date IS NULL`).run(today);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_stock_entry ON stock_items(entry_date)`);
  }

  const stockColsLatest = db.prepare(`PRAGMA table_info(stock_items)`).all() as {
    name: string;
  }[];
  if (!stockColsLatest.some((c) => c.name === "category")) {
    db.exec(`ALTER TABLE stock_items ADD COLUMN category TEXT`);
    const rows = db
      .prepare(`SELECT id, description FROM stock_items`)
      .all() as { id: number; description: string }[];
    const update = db.prepare(`UPDATE stock_items SET category = ? WHERE id = ?`);
    for (const row of rows) {
      update.run(inferStockCategory(row.description), row.id);
    }
    db.exec(`CREATE INDEX IF NOT EXISTS idx_stock_category ON stock_items(category)`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS card_fee_rates (
      installments INTEGER PRIMARY KEY CHECK (installments BETWEEN 1 AND 10),
      fee_percent REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cash_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_account TEXT NOT NULL CHECK (from_account IN ('card', 'pix', 'wallet')),
      to_account TEXT NOT NULL CHECK (to_account IN ('card', 'pix', 'wallet')),
      amount REAL NOT NULL,
      transfer_date TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS cash_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account TEXT NOT NULL CHECK (account IN ('card', 'pix', 'wallet')),
      amount REAL NOT NULL,
      movement_date TEXT NOT NULL,
      kind TEXT NOT NULL,
      description TEXT,
      sale_id INTEGER REFERENCES sales(id),
      receivable_id INTEGER REFERENCES receivable_lines(id),
      expense_id INTEGER REFERENCES expenses(id),
      transfer_id INTEGER REFERENCES cash_transfers(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_cash_movements_account ON cash_movements(account);
    CREATE INDEX IF NOT EXISTS idx_cash_movements_date ON cash_movements(movement_date);
  `);

  const feeCount = db
    .prepare(`SELECT COUNT(*) as c FROM card_fee_rates`)
    .get() as { c: number };
  if (feeCount.c === 0) {
    const insert = db.prepare(
      `INSERT INTO card_fee_rates (installments, fee_percent) VALUES (?, ?)`,
    );
    for (const [n, pct] of Object.entries(DEFAULT_CARD_FEE_PERCENT)) {
      insert.run(Number(n), pct);
    }
  }

  const salesColsCash = db.prepare(`PRAGMA table_info(sales)`).all() as { name: string }[];
  if (!salesColsCash.some((c) => c.name === "receive_account")) {
    db.exec(
      `ALTER TABLE sales ADD COLUMN receive_account TEXT CHECK (receive_account IN ('pix', 'wallet'))`,
    );
  }

  const expenseCols = db.prepare(`PRAGMA table_info(expenses)`).all() as { name: string }[];
  if (!expenseCols.some((c) => c.name === "cash_account")) {
    db.exec(
      `ALTER TABLE expenses ADD COLUMN cash_account TEXT CHECK (cash_account IN ('card', 'pix', 'wallet'))`,
    );
    db.prepare(
      `UPDATE expenses SET cash_account = CASE
        WHEN payment_method = 'Dinheiro' THEN 'wallet'
        WHEN payment_method = 'Cartão' THEN 'card'
        ELSE 'pix'
      END WHERE cash_account IS NULL`,
    ).run();
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const cashCols = db.prepare(`PRAGMA table_info(cash_movements)`).all() as {
    name: string;
  }[];
  if (cashCols.length > 0 && !cashCols.some((c) => c.name === "stock_item_id")) {
    db.exec(
      `ALTER TABLE cash_movements ADD COLUMN stock_item_id INTEGER REFERENCES stock_items(id)`,
    );
  }

  const openingKey = "opening_balances_20261227";
  const openingDone = db
    .prepare(`SELECT value FROM app_meta WHERE key = ?`)
    .get(openingKey) as { value: string } | undefined;
  if (!openingDone) {
    const targets: Record<string, number> = {
      card: 1488.02,
      pix: 5.6,
      wallet: 0,
    };
    const sumRow = db
      .prepare(
        `SELECT account, COALESCE(SUM(amount), 0) as balance FROM cash_movements GROUP BY account`,
      )
      .all() as { account: string; balance: number }[];
    const current: Record<string, number> = { card: 0, pix: 0, wallet: 0 };
    for (const r of sumRow) {
      current[r.account] = r.balance;
    }
    const insertOpening = db.prepare(
      `INSERT INTO cash_movements (account, amount, movement_date, kind, description)
       VALUES (?, ?, ?, 'opening_balance', 'Saldo inicial')`,
    );
    const day = todayISO();
    for (const [account, target] of Object.entries(targets)) {
      const delta = Math.round((target - current[account]) * 100) / 100;
      if (Math.abs(delta) >= 0.005) {
        insertOpening.run(account, delta, day);
      }
    }
    db.prepare(`INSERT INTO app_meta (key, value) VALUES (?, '1')`).run(openingKey);
  }

  migrateStockItemsStatusCheck(db);

  const salesCreditCols = db.prepare(`PRAGMA table_info(sales)`).all() as { name: string }[];
  if (!salesCreditCols.some((c) => c.name === "credit_applied")) {
    db.exec(`ALTER TABLE sales ADD COLUMN credit_applied REAL NOT NULL DEFAULT 0`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS customer_credit_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      amount REAL NOT NULL,
      entry_date TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('exchange', 'overpayment', 'sale_use')),
      description TEXT,
      sale_id INTEGER REFERENCES sales(id),
      warranty_exchange_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_customer_credit_customer ON customer_credit_entries(customer_id);
    CREATE TABLE IF NOT EXISTS warranty_exchanges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      sale_id INTEGER NOT NULL REFERENCES sales(id),
      returned_sale_line_id INTEGER,
      returned_stock_item_id INTEGER,
      returned_sale_price REAL NOT NULL,
      new_stock_item_id INTEGER NOT NULL,
      new_sale_price REAL NOT NULL,
      price_difference REAL NOT NULL,
      exchange_date TEXT NOT NULL,
      settlement TEXT NOT NULL CHECK (settlement IN ('even', 'customer_paid', 'store_credit')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}