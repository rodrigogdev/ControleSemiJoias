import { getDb } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { inferStockCategory } from "@/lib/stock-categories";
import {
  applyPaymentScheduleImport,
  parsePaymentScheduleRows,
} from "@/lib/import/receivables";
import { purgePlaceholderStockItems } from "@/lib/services/stock-cleanup";
import * as XLSX from "xlsx";

function sheetRows(wb: XLSX.WorkBook, name: string): unknown[][] {
  const sheet = wb.Sheets[name];
  if (!sheet) {
    return [];
  }
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null }) as unknown[][];
}

function cellStr(v: unknown): string {
  if (v === null || v === undefined) {
    return "";
  }
  return String(v).trim();
}

function cellNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function isStockImportRow(row: unknown[]): boolean {
  const code = cellStr(row[0]);
  if (!code) {
    return false;
  }
  const description = cellStr(row[1]);
  const purchase = cellNum(row[4]);
  const sale = cellNum(row[5]);
  if (!description && purchase === 0 && sale === 0) {
    return false;
  }
  return true;
}

function excelDate(v: unknown): string {
  if (v instanceof Date) {
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === "number") {
    const parsed = XLSX.SSF.parse_date_code(v);
    if (parsed) {
      const m = String(parsed.m).padStart(2, "0");
      const d = String(parsed.d).padStart(2, "0");
      return `${parsed.y}-${m}-${d}`;
    }
  }
  const s = cellStr(v);
  if (s.includes("/")) {
    const [d, m, y] = s.split("/");
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return s.slice(0, 10) || new Date().toISOString().slice(0, 10);
}

export type ImportResult = {
  customers: number;
  stock: number;
  sales: number;
  saleLines: number;
  expenses: number;
  paymentsMarked: number;
};

export function importWorkbook(buffer: Buffer): ImportResult {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const db = getDb();
  const result: ImportResult = {
    customers: 0,
    stock: 0,
    sales: 0,
    saleLines: 0,
    expenses: 0,
    paymentsMarked: 0,
  };

  const customerIdByLegacy = new Map<number, number>();

  const tx = db.transaction(() => {
    db.exec(`
      DELETE FROM receivable_lines;
      DELETE FROM sale_lines;
      DELETE FROM sales;
      DELETE FROM stock_items;
      DELETE FROM expenses;
      DELETE FROM customers;
    `);

    const customerRows = sheetRows(wb, "Clientes");
    for (let i = 2; i < customerRows.length; i += 1) {
      const row = customerRows[i];
      if (!row?.[1]) {
        continue;
      }
      const legacyId = cellNum(row[0]);
      const name = cellStr(row[1]);
      const phone = cellStr(row[2]) || "00000000000";
      const inserted = db
        .prepare(`INSERT INTO customers (name, phone) VALUES (?, ?)`)
        .run(name, phone);
      customerIdByLegacy.set(legacyId, Number(inserted.lastInsertRowid));
      result.customers += 1;
    }

    const stockRows = sheetRows(wb, "Estoque Lançamento");
    const saleIdByLegacy = new Map<number, number>();
    for (let i = 1; i < stockRows.length; i += 1) {
      const row = stockRows[i];
      if (!isStockImportRow(row)) {
        continue;
      }
      const code = cellStr(row[0]);
      const soldRef = cellStr(row[7]);
      const isSold = soldRef && soldRef !== "0";
      try {
        db.prepare(
          `INSERT INTO stock_items (code, description, category, order_number, supplier, purchase_price, sale_price, entry_date, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          code,
          cellStr(row[1]) || code,
          inferStockCategory(cellStr(row[1]) || code),
          cellStr(row[2]) || null,
          cellStr(row[3]) || null,
          cellNum(row[4]),
          cellNum(row[5]),
          todayISO(),
          isSold ? "sold" : "available",
        );
        result.stock += 1;
      } catch {
        continue;
      }
    }

    const vendasRows = sheetRows(wb, "Vendas");
    const salesByLegacy = new Map<number, { customerId: number; date: string; lines: unknown[][] }>();

    for (let i = 2; i < vendasRows.length; i += 1) {
      const row = vendasRows[i];
      const legacySale = cellNum(row[0]);
      const legacyCustomer = cellNum(row[1]);
      const customerId = customerIdByLegacy.get(legacyCustomer);
      if (!legacySale || !customerId) {
        continue;
      }
      if (!salesByLegacy.has(legacySale)) {
        salesByLegacy.set(legacySale, {
          customerId,
          date: excelDate(row[7]),
          lines: [],
        });
      }
      salesByLegacy.get(legacySale)!.lines.push(row);
    }

    for (const [legacySaleId, group] of salesByLegacy) {
      const gross = group.lines.reduce((s, row) => s + cellNum(row[6]), 0);
      const saleInsert = db
        .prepare(
          `INSERT INTO sales (customer_id, sale_date, modality, gross_total, net_total, installment_count)
           VALUES (?, ?, 'avista', ?, ?, 1)`,
        )
        .run(group.customerId, group.date, gross, gross);
      const saleId = Number(saleInsert.lastInsertRowid);
      saleIdByLegacy.set(legacySaleId, saleId);
      result.sales += 1;

      for (const row of group.lines) {
        const code = cellStr(row[3]);
        const stock = db
          .prepare(`SELECT id FROM stock_items WHERE code = ?`)
          .get(code) as { id: number } | undefined;
        db.prepare(
          `INSERT INTO sale_lines (sale_id, stock_item_id, item_code, description, cost, sale_price)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).run(
          saleId,
          stock?.id ?? null,
          code,
          cellStr(row[4]),
          cellNum(row[5]),
          cellNum(row[6]),
        );
        if (stock) {
          db.prepare(`UPDATE stock_items SET status = 'sold', sale_id = ? WHERE id = ?`).run(
            saleId,
            stock.id,
          );
        }
        result.saleLines += 1;
      }

    }

    const recebRows = sheetRows(wb, "Recebimentos");
    const schedule = parsePaymentScheduleRows(recebRows);
    const receivableLines = applyPaymentScheduleImport(db, customerIdByLegacy, schedule);
    result.paymentsMarked = schedule.filter((p) => p.paid).length;
    void receivableLines;

    purgePlaceholderStockItems();

    const despesasRows = sheetRows(wb, "Despesas");
    for (let i = 2; i < despesasRows.length; i += 1) {
      const row = despesasRows[i];
      const desc = cellStr(row[0]);
      if (!desc) {
        continue;
      }
      db.prepare(
        `INSERT INTO expenses (description, amount, payment_method, expense_date)
         VALUES (?, ?, ?, ?)`,
      ).run(desc, cellNum(row[1]), cellStr(row[2]) || "Pix", excelDate(row[3]));
      result.expenses += 1;
    }
  });

  tx();
  return result;
}