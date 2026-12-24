import { getDb } from "@/lib/db";
import { expensesTotalForMonth } from "@/lib/services/expenses";
import { salesStatsForMonth } from "@/lib/services/sales";
import { getStockValuation } from "@/lib/services/stock";

export function monthlyProfitReport(month: string) {
  const sales = salesStatsForMonth(month);
  const expenses = expensesTotalForMonth(month);
  const netProfit = sales.revenue - sales.cost - expenses;
  const marginPct = sales.revenue > 0 ? netProfit / sales.revenue : 0;
  return {
    month,
    revenue: sales.revenue,
    cost: sales.cost,
    expenses,
    netProfit,
    marginPct,
    salesCount: sales.sales_count,
    pieces: sales.pieces,
  };
}

export function listMonthlyReports(year: number) {
  return Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, "0")}`;
    return monthlyProfitReport(month);
  }).filter((r) => r.revenue > 0 || r.expenses > 0);
}

export function inventoryReport() {
  return getStockValuation();
}