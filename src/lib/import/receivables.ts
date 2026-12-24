import { getDb } from "@/lib/db";
import type Database from "better-sqlite3";

const LEGACY_SALE_DATE = "1970-01-01";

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

function excelDate(v: unknown): string {
  if (v instanceof Date) {
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === "number") {
    return new Date((v - 25569) * 86400 * 1000).toISOString().slice(0, 10);
  }
  const s = cellStr(v);
  return s.slice(0, 10) || new Date().toISOString().slice(0, 10);
}

export type PaymentScheduleRow = {
  legacyCustomerId: number;
  amount: number;
  dueDate: string;
  paid: boolean;
};

export function parsePaymentScheduleRows(
  recebRows: unknown[][],
): PaymentScheduleRow[] {
  const rows: PaymentScheduleRow[] = [];
  for (let i = 2; i < recebRows.length; i += 1) {
    const row = recebRows[i];
    const legacyCustomerId = cellNum(row?.[5]);
    const amount = cellNum(row?.[7]);
    if (!legacyCustomerId || amount <= 0) {
      continue;
    }
    const paidFlag = cellStr(row?.[10]).toLowerCase();
    rows.push({
      legacyCustomerId,
      amount,
      dueDate: excelDate(row?.[8]),
      paid: paidFlag === "sim",
    });
  }
  return rows;
}

export function applyPaymentScheduleImport(
  db: Database.Database,
  customerIdByLegacy: Map<number, number>,
  schedule: PaymentScheduleRow[],
): number {
  db.prepare(`DELETE FROM receivable_lines`).run();
  db.prepare(`DELETE FROM sales WHERE sale_date = ?`).run(LEGACY_SALE_DATE);

  const insertReceivable = db.prepare(
    `INSERT INTO receivable_lines (sale_id, sequence, amount, due_date, status, paid_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertLegacySale = db.prepare(
    `INSERT INTO sales (
      customer_id, sale_date, modality, gross_total, net_total, installment_count
    ) VALUES (?, ?, 'parcelado', 0, 0, 0)`,
  );

  const legacySaleByCustomer = new Map<number, number>();
  const sequenceBySale = new Map<number, number>();
  const customersWithSchedule = new Set<number>();
  let lines = 0;

  const tx = db.transaction(() => {
    for (const entry of schedule) {
      const customerId = customerIdByLegacy.get(entry.legacyCustomerId);
      if (!customerId) {
        continue;
      }
      customersWithSchedule.add(customerId);

      let saleId = legacySaleByCustomer.get(customerId);
      if (!saleId) {
        const result = insertLegacySale.run(customerId, LEGACY_SALE_DATE);
        saleId = Number(result.lastInsertRowid);
        legacySaleByCustomer.set(customerId, saleId);
        sequenceBySale.set(saleId, 0);
      }

      const seq = (sequenceBySale.get(saleId) ?? 0) + 1;
      sequenceBySale.set(saleId, seq);
      const status = entry.paid ? "paid" : "open";
      const paidAt = entry.paid ? entry.dueDate : null;
      insertReceivable.run(
        saleId,
        seq,
        entry.amount,
        entry.dueDate,
        status,
        paidAt,
      );
      lines += 1;
    }

    const salesNeedingReceivable = db
      .prepare(
        `SELECT id, customer_id, sale_date, gross_total FROM sales
         WHERE status = 'active' AND sale_date != ?
         ORDER BY sale_date, id`,
      )
      .all(LEGACY_SALE_DATE) as {
      id: number;
      customer_id: number;
      sale_date: string;
      gross_total: number;
    }[];

    for (const sale of salesNeedingReceivable) {
      if (customersWithSchedule.has(sale.customer_id)) {
        continue;
      }
      insertReceivable.run(
        sale.id,
        1,
        sale.gross_total,
        sale.sale_date,
        "open",
        null,
      );
      lines += 1;
    }
  });

  tx();
  return lines;
}

export function rebuildReceivablesForLegacyIds(
  customerIdByLegacy: Map<number, number>,
  schedule: PaymentScheduleRow[],
): number {
  return applyPaymentScheduleImport(getDb(), customerIdByLegacy, schedule);
}