import { getDb } from "@/lib/db";

export function purgePlaceholderStockItems(): number {
  const db = getDb();
  const result = db
    .prepare(
      `DELETE FROM stock_items
       WHERE status = 'available'
         AND purchase_price = 0
         AND sale_price = 0
         AND code = description
         AND (order_number IS NULL OR order_number = '')
         AND (supplier IS NULL OR supplier = '')`,
    )
    .run();
  return result.changes;
}