import { getDb } from "@/lib/db";
import type { Customer } from "@/lib/types";

export function listCustomers(search?: string): Customer[] {
  const db = getDb();
  if (search?.trim()) {
    const q = `%${search.trim()}%`;
    return db
      .prepare(
        `SELECT * FROM customers
         WHERE name LIKE ? OR phone LIKE ?
         ORDER BY name COLLATE NOCASE`,
      )
      .all(q, q) as Customer[];
  }
  return db
    .prepare(`SELECT * FROM customers ORDER BY name COLLATE NOCASE`)
    .all() as Customer[];
}

export function getCustomer(id: number): Customer | undefined {
  return getDb()
    .prepare(`SELECT * FROM customers WHERE id = ?`)
    .get(id) as Customer | undefined;
}

export function createCustomer(name: string, phone: string): Customer {
  const db = getDb();
  const result = db
    .prepare(`INSERT INTO customers (name, phone) VALUES (?, ?)`)
    .run(name.trim(), phone.trim());
  return getCustomer(Number(result.lastInsertRowid))!;
}

export function updateCustomer(id: number, name: string, phone: string): Customer {
  getDb()
    .prepare(`UPDATE customers SET name = ?, phone = ? WHERE id = ?`)
    .run(name.trim(), phone.trim(), id);
  return getCustomer(id)!;
}

export function deleteCustomer(id: number) {
  const sales = getDb()
    .prepare(`SELECT COUNT(*) as c FROM sales WHERE customer_id = ? AND status = 'active'`)
    .get(id) as { c: number };
  if (sales.c > 0) {
    throw new Error("Cliente possui vendas ativas e não pode ser excluído.");
  }
  getDb().prepare(`DELETE FROM customers WHERE id = ?`).run(id);
}

export function getCustomerPendingBalance(customerId: number): number {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(r.amount), 0) as total
       FROM receivable_lines r
       JOIN sales s ON s.id = r.sale_id
       WHERE s.customer_id = ? AND s.status = 'active' AND r.status = 'open'`,
    )
    .get(customerId) as { total: number };
  return row.total;
}

export function getCustomersWithPending(): { count: number; total: number } {
  const row = getDb()
    .prepare(
      `SELECT COUNT(DISTINCT s.customer_id) as count, COALESCE(SUM(r.amount), 0) as total
       FROM receivable_lines r
       JOIN sales s ON s.id = r.sale_id
       WHERE s.status = 'active' AND r.status = 'open'`,
    )
    .get() as { count: number; total: number };
  return row;
}