import type Database from "better-sqlite3";
import { todayISO } from "@/lib/dates";
import { inferStockCategory } from "@/lib/stock-categories";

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
}