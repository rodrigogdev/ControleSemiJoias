import type { CashAccountKey } from "@/lib/cash-accounts";
import { getDb } from "@/lib/db";
import { debitAccount, reverseExpenseCash } from "@/lib/services/cash";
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
  cashAccount: CashAccountKey;
  expenseDate: string;
}): Expense {
  const db = getDb();
  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO expenses (description, amount, payment_method, cash_account, expense_date)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        input.description.trim(),
        input.amount,
        input.paymentMethod,
        input.cashAccount,
        input.expenseDate,
      );
    const expenseId = Number(result.lastInsertRowid);
    debitAccount({
      account: input.cashAccount,
      amount: input.amount,
      movementDate: input.expenseDate,
      kind: "expense",
      description: input.description.trim(),
      expenseId,
    });
    return expenseId;
  });
  const expenseId = tx();
  return db.prepare(`SELECT * FROM expenses WHERE id = ?`).get(expenseId) as Expense;
}

export function deleteExpense(id: number) {
  const db = getDb();
  db.transaction(() => {
    reverseExpenseCash(id);
    db.prepare(`DELETE FROM expenses WHERE id = ?`).run(id);
  })();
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