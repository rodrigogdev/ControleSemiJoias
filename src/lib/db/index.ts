import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { migrateDatabase } from "@/lib/db/migrate";

const DATA_DIR =
  process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

let db: Database.Database | null = null;

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sales (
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

CREATE TABLE IF NOT EXISTS stock_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  category TEXT,
  order_number TEXT,
  supplier TEXT,
  purchase_price REAL NOT NULL,
  sale_price REAL NOT NULL,
  entry_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold')),
  sale_id INTEGER REFERENCES sales(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sale_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  stock_item_id INTEGER REFERENCES stock_items(id),
  item_code TEXT NOT NULL,
  description TEXT NOT NULL,
  cost REAL NOT NULL,
  sale_price REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS receivable_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL,
  amount REAL NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paid')),
  paid_at TEXT
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  description TEXT NOT NULL,
  amount REAL NOT NULL,
  payment_method TEXT NOT NULL,
  expense_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_stock_status ON stock_items(status);
CREATE INDEX IF NOT EXISTS idx_stock_code ON stock_items(code);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_receivable_status ON receivable_lines(status);
CREATE INDEX IF NOT EXISTS idx_receivable_due ON receivable_lines(due_date);
`;

export function getDbPath(): string {
  return path.join(DATA_DIR, "app.db");
}

export function getDb(): Database.Database {
  if (db) {
    return db;
  }
  ensureDataDir();
  db = new Database(getDbPath());
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);
  migrateDatabase(db);
  return db;
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

export function wipeAllData() {
  const database = getDb();
  database.exec(`
    DELETE FROM customer_credit_entries;
    DELETE FROM warranty_exchanges;
    DELETE FROM cash_movements;
    DELETE FROM cash_transfers;
    DELETE FROM receivable_lines;
    DELETE FROM sale_lines;
    DELETE FROM sales;
    DELETE FROM stock_items;
    DELETE FROM expenses;
    DELETE FROM customers;
  `);
}

function removeDbFiles() {
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${getDbPath()}${suffix}`;
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }
}

export function restoreDatabase(buffer: Buffer) {
  if (buffer.length < 16) {
    throw new Error("Arquivo inválido: banco SQLite vazio ou corrompido.");
  }
  const header = buffer.subarray(0, 15).toString("utf8");
  if (header !== "SQLite format 3") {
    throw new Error("Arquivo inválido: selecione um backup .db deste sistema.");
  }
  const maxBytes = 50 * 1024 * 1024;
  if (buffer.length > maxBytes) {
    throw new Error("Arquivo muito grande (máx. 50 MB).");
  }
  closeDb();
  ensureDataDir();
  const previousBuffer = fs.existsSync(getDbPath())
    ? fs.readFileSync(getDbPath())
    : null;
  removeDbFiles();
  fs.writeFileSync(getDbPath(), buffer);
  try {
    const database = getDb();
    const integrity = database.pragma("integrity_check", { simple: true }) as string;
    if (integrity !== "ok") {
      throw new Error("Backup corrompido: integridade do banco falhou.");
    }
  } catch (e) {
    closeDb();
    removeDbFiles();
    if (previousBuffer) {
      fs.writeFileSync(getDbPath(), previousBuffer);
    }
    getDb();
    if (e instanceof Error) {
      throw e;
    }
    throw new Error("Falha ao restaurar backup.");
  }
}

export function resetDatabase() {
  closeDb();
  removeDbFiles();
  getDb();
}