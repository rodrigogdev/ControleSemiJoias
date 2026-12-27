import type { CashAccountKey } from "@/lib/cash-accounts";
import { getDb } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { roundMoney } from "@/lib/money";
import { debitStockPurchase } from "@/lib/services/cash";
import {
  inferStockCategory,
  STOCK_CATEGORY_SUGGESTIONS,
} from "@/lib/stock-categories";
import { allocateStockCodes, peekNextStockCode } from "@/lib/services/stock-codes";
import type { StockItem, StockStatus } from "@/lib/types";

export type StockInput = {
  code?: string;
  description: string;
  category?: string;
  orderNumber?: string;
  supplier?: string;
  purchasePrice: number;
  salePrice: number;
  entryDate?: string;
  cashAccount: CashAccountKey;
};

function resolveCategory(description: string, category?: string): string {
  const trimmed = category?.trim();
  if (trimmed) {
    return trimmed;
  }
  return inferStockCategory(description);
}

export function listStock(options?: {
  status?: StockStatus | "all";
  search?: string;
}): StockItem[] {
  const db = getDb();
  const status = options?.status ?? "available";
  const search = options?.search?.trim();
  let sql = `SELECT * FROM stock_items WHERE 1=1`;
  const params: unknown[] = [];

  if (status !== "all") {
    sql += ` AND status = ?`;
    params.push(status);
  }
  if (search) {
    sql += ` AND (code LIKE ? OR description LIKE ? OR supplier LIKE ? OR order_number LIKE ? OR category LIKE ?)`;
    const q = `%${search}%`;
    params.push(q, q, q, q, q);
  }
  sql += ` ORDER BY
    CASE WHEN instr(code, '-') = 0 AND code GLOB '[0-9]*' THEN 0 ELSE 1 END,
    CASE WHEN instr(code, '-') = 0 AND code GLOB '[0-9]*' THEN CAST(code AS INTEGER) ELSE NULL END,
    code COLLATE NOCASE`;
  return db.prepare(sql).all(...params) as StockItem[];
}

export function getStockItem(id: number): StockItem | undefined {
  return getDb()
    .prepare(`SELECT * FROM stock_items WHERE id = ?`)
    .get(id) as StockItem | undefined;
}

export function getStockByCode(code: string): StockItem | undefined {
  return getDb()
    .prepare(`SELECT * FROM stock_items WHERE code = ?`)
    .get(code.trim()) as StockItem | undefined;
}

export function createStockItem(input: StockInput): StockItem {
  const db = getDb();
  const code = input.code?.trim() || peekNextStockCode();
  const existing = getStockByCode(code);
  if (existing) {
    throw new Error(`Código ${code} já existe no estoque.`);
  }
  const entryDate = input.entryDate?.trim() || todayISO();
  const cost = roundMoney(input.purchasePrice);
  if (cost <= 0) {
    throw new Error("Preço de compra deve ser maior que zero.");
  }
  let itemId = 0;
  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO stock_items (code, description, category, order_number, supplier, purchase_price, sale_price, entry_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        code,
        input.description.trim(),
        resolveCategory(input.description, input.category),
        input.orderNumber?.trim() || null,
        input.supplier?.trim() || null,
        input.purchasePrice,
        input.salePrice,
        entryDate,
      );
    itemId = Number(result.lastInsertRowid);
    debitStockPurchase({
      account: input.cashAccount,
      amount: cost,
      movementDate: entryDate,
      stockItemId: itemId,
      description: `Compra estoque #${code}`,
    });
  });
  tx();
  return getStockItem(itemId)!;
}

export function createStockBatch(
  meta: {
    orderNumber?: string;
    supplier?: string;
    entryDate?: string;
    cashAccount: CashAccountKey;
  },
  lines: Omit<
    StockInput,
    "orderNumber" | "supplier" | "code" | "entryDate" | "cashAccount"
  >[],
): number {
  let created = 0;
  const db = getDb();
  const insert = db.prepare(
    `INSERT INTO stock_items (code, description, category, order_number, supplier, purchase_price, sale_price, entry_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const entryDate = meta.entryDate?.trim() || todayISO();
  const tx = db.transaction(() => {
    const codes = allocateStockCodes(lines.length);
    let totalCost = 0;
    lines.forEach((line, index) => {
      insert.run(
        codes[index],
        line.description.trim(),
        resolveCategory(line.description, line.category),
        meta.orderNumber?.trim() || null,
        meta.supplier?.trim() || null,
        line.purchasePrice,
        line.salePrice,
        entryDate,
      );
      totalCost += line.purchasePrice;
      created += 1;
    });
    totalCost = roundMoney(totalCost);
    if (totalCost <= 0) {
      throw new Error("Informe custos válidos nas linhas do pedido.");
    }
    debitStockPurchase({
      account: meta.cashAccount,
      amount: totalCost,
      movementDate: entryDate,
      description: `Compra pedido${meta.orderNumber ? ` ${meta.orderNumber}` : ""} (${created} itens)`,
    });
  });
  tx();
  return created;
}

export function updateStockItem(
  id: number,
  input: Partial<StockInput> & { description?: string },
): StockItem {
  const item = getStockItem(id);
  if (!item) {
    throw new Error("Item não encontrado.");
  }
  if (item.status === "sold") {
    throw new Error("Item vendido não pode ser editado.");
  }
  getDb()
    .prepare(
      `UPDATE stock_items SET
        description = COALESCE(?, description),
        category = COALESCE(?, category),
        order_number = COALESCE(?, order_number),
        supplier = COALESCE(?, supplier),
        purchase_price = COALESCE(?, purchase_price),
        sale_price = COALESCE(?, sale_price),
        entry_date = COALESCE(?, entry_date)
       WHERE id = ?`,
    )
    .run(
      input.description?.trim() ?? null,
      input.category?.trim() ?? null,
      input.orderNumber?.trim() ?? null,
      input.supplier?.trim() ?? null,
      input.purchasePrice ?? null,
      input.salePrice ?? null,
      input.entryDate?.trim() ?? null,
      id,
    );
  return getStockItem(id)!;
}

export function getStockValuation() {
  const row = getDb()
    .prepare(
      `SELECT
        COUNT(*) as pieces,
        COALESCE(SUM(purchase_price), 0) as cost,
        COALESCE(SUM(sale_price), 0) as retail
       FROM stock_items WHERE status = 'available'`,
    )
    .get() as { pieces: number; cost: number; retail: number };
  return row;
}

export type StockSummary = {
  available: { pieces: number; cost: number; retail: number; margin: number };
  sold: { pieces: number; cost: number; retail: number };
  total: { pieces: number };
};

export function getStockSummary(): StockSummary {
  const db = getDb();
  const available = db
    .prepare(
      `SELECT
        COUNT(*) as pieces,
        COALESCE(SUM(purchase_price), 0) as cost,
        COALESCE(SUM(sale_price), 0) as retail
       FROM stock_items WHERE status = 'available'`,
    )
    .get() as { pieces: number; cost: number; retail: number };
  const sold = db
    .prepare(
      `SELECT
        COUNT(*) as pieces,
        COALESCE(SUM(purchase_price), 0) as cost,
        COALESCE(SUM(sale_price), 0) as retail
       FROM stock_items WHERE status = 'sold'`,
    )
    .get() as { pieces: number; cost: number; retail: number };
  const total = db
    .prepare(`SELECT COUNT(*) as pieces FROM stock_items`)
    .get() as { pieces: number };

  return {
    available: {
      ...available,
      margin: available.retail - available.cost,
    },
    sold,
    total,
  };
}

export function getStockPurchasesForMonth(monthKey: string): {
  pieces: number;
  cost: number;
} {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS pieces, COALESCE(SUM(purchase_price), 0) AS cost
       FROM stock_items
       WHERE entry_date IS NOT NULL AND entry_date != ''
         AND substr(entry_date, 1, 7) = ?`,
    )
    .get(monthKey) as { pieces: number; cost: number };
  return row ?? { pieces: 0, cost: 0 };
}

export type StockCategorySummaryRow = {
  category: string;
  pieces: number;
  cost: number;
  retail: number;
};

export function getStockSummaryByCategory(): StockCategorySummaryRow[] {
  return getDb()
    .prepare(
      `SELECT COALESCE(NULLIF(trim(category), ''), 'Outros') AS category,
        COUNT(*) AS pieces,
        COALESCE(SUM(purchase_price), 0) AS cost,
        COALESCE(SUM(sale_price), 0) AS retail
      FROM stock_items
      WHERE status = 'available'
      GROUP BY COALESCE(NULLIF(trim(category), ''), 'Outros')
      ORDER BY category COLLATE NOCASE`,
    )
    .all() as StockCategorySummaryRow[];
}

export function listStockCategories(): string[] {
  const db = getDb();
  const fromDb = db
    .prepare(
      `SELECT DISTINCT category FROM stock_items
       WHERE category IS NOT NULL AND trim(category) != ''
       ORDER BY category COLLATE NOCASE`,
    )
    .all() as { category: string }[];
  const merged = new Set<string>([...STOCK_CATEGORY_SUGGESTIONS]);
  for (const row of fromDb) {
    merged.add(row.category);
  }
  return Array.from(merged).sort((a, b) => a.localeCompare(b, "pt-BR"));
}