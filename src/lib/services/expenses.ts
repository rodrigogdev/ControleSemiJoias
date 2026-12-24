import { getDb } from "@/lib/db";
import type { Expense } from "@/lib/types";

export function listExpenses(month?: string): Expense[] {
  const db = getDb();
  if (month) {
    return db
      .prepare(
        `SELECT * FROM expenses
         WHERE substr(expense_date, 1, 7) = ?
         ORDER BY expense_date DESC`,
      )
      .all(month) as Expense[];
  }
  return db
    .prepare(`SELECT * FROM expenses ORDER BY expense_date DESC`)
    .all() as Expense[];
}

export function createExpense(input: {
  description: string;
  amount: number;
  paymentMethod: string;
  expenseDate: string;
}): Expense {
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO expenses (description, amount, payment_method, expense_date)
       VALUES (?, ?, ?, ?)`,
    )
    .run(
      input.description.trim(),
      input.amount,
      input.paymentMethod,
      input.expenseDate,
    );
  return db
    .prepare(`SELECT * FROM expenses WHERE id = ?`)
    .get(result.lastInsertRowid) as Expense;
}

export function deleteExpense(id: number) {
  getDb().prepare(`DELETE FROM expenses WHERE id = ?`).run(id);
}

export function expensesTotalForMonth(month: string): number {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) as total FROM expenses
       WHERE substr(expense_date, 1, 7) = ?`,
    )
    .get(month) as { total: number };
  return row.total;
}