import { getDb } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { roundMoney } from "@/lib/money";
import type { ReceivableLine } from "@/lib/types";

export type CustomerOpenBalance = {
  customer_id: number;
  customer_name: string;
  open_total: number;
};

export type ReceivableRow = ReceivableLine & {
  sale_date: string;
  customer_id: number;
  customer_name: string;
  sale_status: string;
  modality: string;
};

export function listReceivables(filters?: {
  status?: "open" | "paid" | "all";
  overdue?: boolean;
  customerId?: number;
  customerQuery?: string;
}): ReceivableRow[] {
  const db = getDb();
  let sql = `SELECT r.*, s.sale_date, s.customer_id, s.status as sale_status, s.modality,
      c.name as customer_name
    FROM receivable_lines r
    JOIN sales s ON s.id = r.sale_id
    JOIN customers c ON c.id = s.customer_id
    WHERE s.status = 'active'`;
  const params: unknown[] = [];
  if (filters?.status && filters.status !== "all") {
    sql += ` AND r.status = ?`;
    params.push(filters.status);
  }
  if (filters?.customerId) {
    sql += ` AND s.customer_id = ?`;
    params.push(filters.customerId);
  }
  const query = filters?.customerQuery?.trim();
  if (query) {
    sql += ` AND c.name LIKE ?`;
    params.push(`%${query}%`);
  }
  if (filters?.overdue) {
    sql += ` AND r.status = 'open' AND r.due_date < ?`;
    params.push(todayISO());
  }
  sql += ` ORDER BY r.due_date, r.id`;
  return db.prepare(sql).all(...params) as ReceivableRow[];
}

export function markReceivablePaid(id: number, paidAt?: string): void {
  getDb()
    .prepare(
      `UPDATE receivable_lines SET status = 'paid', paid_at = ? WHERE id = ? AND status = 'open'`,
    )
    .run(paidAt ?? todayISO(), id);
}

export function markReceivableOpen(id: number): void {
  getDb()
    .prepare(
      `UPDATE receivable_lines SET status = 'open', paid_at = NULL WHERE id = ?`,
    )
    .run(id);
}

export function receivablesSummary() {
  const db = getDb();
  const open = db
    .prepare(
      `SELECT COALESCE(SUM(r.amount), 0) as total FROM receivable_lines r
       JOIN sales s ON s.id = r.sale_id
       WHERE s.status = 'active' AND r.status = 'open'`,
    )
    .get() as { total: number };
  const overdue = db
    .prepare(
      `SELECT COUNT(*) as c, COALESCE(SUM(r.amount), 0) as total FROM receivable_lines r
       JOIN sales s ON s.id = r.sale_id
       WHERE s.status = 'active' AND r.status = 'open' AND r.due_date < ?`,
    )
    .get(todayISO()) as { c: number; total: number };
  const receivedMonth = db
    .prepare(
      `SELECT COALESCE(SUM(r.amount), 0) as total FROM receivable_lines r
       JOIN sales s ON s.id = r.sale_id
       WHERE r.status = 'paid' AND substr(r.paid_at, 1, 7) = substr(?, 1, 7)`,
    )
    .get(todayISO().slice(0, 7)) as { total: number };
  return {
    openTotal: open.total,
    overdueCount: overdue.c,
    overdueTotal: overdue.total,
    receivedThisMonth: receivedMonth.total,
  };
}

export function listCustomerOpenBalances(): CustomerOpenBalance[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT s.customer_id, c.name as customer_name,
        SUM(r.amount) as open_total
      FROM receivable_lines r
      JOIN sales s ON s.id = r.sale_id
      JOIN customers c ON c.id = s.customer_id
      WHERE s.status = 'active' AND r.status = 'open'
      GROUP BY s.customer_id
      HAVING SUM(r.amount) > 0.01
      ORDER BY c.name COLLATE NOCASE`,
    )
    .all() as CustomerOpenBalance[];
}

export function applyManualCustomerPayment(
  customerId: number,
  amount: number,
  paidAt: string,
): void {
  const db = getDb();
  let remaining = roundMoney(amount);
  if (remaining <= 0) {
    throw new Error("Informe um valor maior que zero.");
  }

  const tx = db.transaction(() => {
    const open = db
      .prepare(
        `SELECT r.id, r.sale_id, r.sequence, r.amount, r.due_date
         FROM receivable_lines r
         JOIN sales s ON s.id = r.sale_id
         WHERE s.customer_id = ? AND s.status = 'active' AND r.status = 'open'
         ORDER BY r.due_date, r.sequence, r.id`,
      )
      .all(customerId) as {
      id: number;
      sale_id: number;
      sequence: number;
      amount: number;
      due_date: string;
    }[];

    const openTotal = roundMoney(open.reduce((s, r) => s + r.amount, 0));
    if (openTotal < remaining - 0.01) {
      throw new Error("Valor maior que o saldo em aberto do cliente.");
    }

    const markPaid = db.prepare(
      `UPDATE receivable_lines SET status = 'paid', paid_at = ? WHERE id = ?`,
    );
    const reduceAmount = db.prepare(
      `UPDATE receivable_lines SET amount = ? WHERE id = ?`,
    );
    const insertPaidSlice = db.prepare(
      `INSERT INTO receivable_lines (sale_id, sequence, amount, due_date, status, paid_at)
       VALUES (?, ?, ?, ?, 'paid', ?)`,
    );
    const nextSequence = db.prepare(
      `SELECT COALESCE(MAX(sequence), 0) as m FROM receivable_lines WHERE sale_id = ?`,
    );

    for (const rec of open) {
      if (remaining <= 0.01) {
        break;
      }
      if (remaining >= rec.amount - 0.01) {
        markPaid.run(paidAt, rec.id);
        remaining = roundMoney(remaining - rec.amount);
        continue;
      }
      const paidSlice = remaining;
      const newOpen = roundMoney(rec.amount - paidSlice);
      const seqRow = nextSequence.get(rec.sale_id) as { m: number };
      insertPaidSlice.run(
        rec.sale_id,
        seqRow.m + 1,
        paidSlice,
        rec.due_date,
        paidAt,
      );
      reduceAmount.run(newOpen, rec.id);
      remaining = 0;
    }
  });

  tx();
}