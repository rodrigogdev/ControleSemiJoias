import { getDb } from "@/lib/db";

export type CustomerSaleSummary = {
  id: number;
  sale_date: string;
  gross_total: number;
  paid: number;
  open: number;
  status: string;
  item_count: number;
};

export type CustomerPurchaseLine = {
  sale_id: number;
  sale_date: string;
  item_code: string;
  description: string;
  sale_price: number;
};

export type CustomerPurchaseSummary = {
  totalPurchased: number;
  totalPaid: number;
  totalOpen: number;
  salesCount: number;
  piecesCount: number;
  sales: CustomerSaleSummary[];
  items: CustomerPurchaseLine[];
};

export function getCustomerPurchaseSummary(
  customerId: number,
): CustomerPurchaseSummary {
  const db = getDb();

  const totals = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN s.status = 'active' THEN s.gross_total ELSE 0 END), 0) as purchased,
        COALESCE(SUM(CASE WHEN s.status = 'active' AND r.status = 'paid' THEN r.amount ELSE 0 END), 0) as paid,
        COALESCE(SUM(CASE WHEN s.status = 'active' AND r.status = 'open' THEN r.amount ELSE 0 END), 0) as open
       FROM sales s
       LEFT JOIN receivable_lines r ON r.sale_id = s.id
       WHERE s.customer_id = ?`,
    )
    .get(customerId) as { purchased: number; paid: number; open: number };

  const salesCount = db
    .prepare(
      `SELECT COUNT(*) as c FROM sales WHERE customer_id = ? AND status = 'active'`,
    )
    .get(customerId) as { c: number };

  const piecesCount = db
    .prepare(
      `SELECT COUNT(*) as c FROM sale_lines sl
       JOIN sales s ON s.id = sl.sale_id
       WHERE s.customer_id = ? AND s.status = 'active'`,
    )
    .get(customerId) as { c: number };

  const sales = db
    .prepare(
      `SELECT
        s.id,
        s.sale_date,
        s.gross_total,
        s.status,
        (SELECT COUNT(*) FROM sale_lines WHERE sale_id = s.id) as item_count,
        (SELECT COALESCE(SUM(amount), 0) FROM receivable_lines WHERE sale_id = s.id AND status = 'paid') as paid,
        (SELECT COALESCE(SUM(amount), 0) FROM receivable_lines WHERE sale_id = s.id AND status = 'open') as open
       FROM sales s
       WHERE s.customer_id = ?
       ORDER BY s.sale_date DESC, s.id DESC`,
    )
    .all(customerId) as CustomerSaleSummary[];

  const items = db
    .prepare(
      `SELECT s.id as sale_id, s.sale_date, sl.item_code, sl.description, sl.sale_price
       FROM sale_lines sl
       JOIN sales s ON s.id = sl.sale_id
       WHERE s.customer_id = ? AND s.status = 'active'
       ORDER BY s.sale_date DESC, sl.id DESC`,
    )
    .all(customerId) as CustomerPurchaseLine[];

  return {
    totalPurchased: totals.purchased,
    totalPaid: totals.paid,
    totalOpen: totals.open,
    salesCount: salesCount.c,
    piecesCount: piecesCount.c,
    sales,
    items,
  };
}