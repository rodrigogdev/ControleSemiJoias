import { getDb } from "@/lib/db";
import { roundMoney } from "@/lib/money";

export type CustomerCreditEntry = {
  id: number;
  customer_id: number;
  amount: number;
  entry_date: string;
  kind: "exchange" | "overpayment" | "sale_use";
  description: string | null;
  sale_id: number | null;
  warranty_exchange_id: number | null;
  created_at: string;
};

export function getCustomerCreditBalance(customerId: number): number {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) as balance FROM customer_credit_entries WHERE customer_id = ?`,
    )
    .get(customerId) as { balance: number };
  return roundMoney(row.balance);
}

export function listCustomerCreditEntries(customerId: number, limit = 50): CustomerCreditEntry[] {
  return getDb()
    .prepare(
      `SELECT * FROM customer_credit_entries WHERE customer_id = ?
       ORDER BY entry_date DESC, id DESC LIMIT ?`,
    )
    .all(customerId, limit) as CustomerCreditEntry[];
}

export function listCustomersWithCredit(): { customer_id: number; customer_name: string; balance: number }[] {
  return getDb()
    .prepare(
      `SELECT c.id as customer_id, c.name as customer_name, SUM(e.amount) as balance
       FROM customer_credit_entries e
       JOIN customers c ON c.id = e.customer_id
       GROUP BY c.id
       HAVING SUM(e.amount) > 0.01
       ORDER BY c.name COLLATE NOCASE`,
    )
    .all() as { customer_id: number; customer_name: string; balance: number }[];
}

export function addCustomerCredit(input: {
  customerId: number;
  amount: number;
  entryDate: string;
  kind: CustomerCreditEntry["kind"];
  description?: string;
  saleId?: number;
  warrantyExchangeId?: number;
}): void {
  const amount = roundMoney(input.amount);
  if (amount <= 0) {
    throw new Error("Crédito deve ser maior que zero.");
  }
  getDb()
    .prepare(
      `INSERT INTO customer_credit_entries (
        customer_id, amount, entry_date, kind, description, sale_id, warranty_exchange_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.customerId,
      amount,
      input.entryDate,
      input.kind,
      input.description ?? null,
      input.saleId ?? null,
      input.warrantyExchangeId ?? null,
    );
}

export function useCustomerCredit(input: {
  customerId: number;
  amount: number;
  entryDate: string;
  saleId?: number;
  description?: string;
}): void {
  const amount = roundMoney(input.amount);
  if (amount <= 0) {
    return;
  }
  const balance = getCustomerCreditBalance(input.customerId);
  if (balance + 0.01 < amount) {
    throw new Error(`Crédito insuficiente (disponível ${balance.toFixed(2)}).`);
  }
  getDb()
    .prepare(
      `INSERT INTO customer_credit_entries (
        customer_id, amount, entry_date, kind, description, sale_id
      ) VALUES (?, ?, ?, 'sale_use', ?, ?)`,
    )
    .run(
      input.customerId,
      -amount,
      input.entryDate,
      input.description ?? "Uso em venda",
      input.saleId ?? null,
    );
}