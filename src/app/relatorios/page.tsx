import { Card, PageHeader, tableClass } from "@/components/ui";
import { formatBRL } from "@/lib/money";
import { inventoryReport, listMonthlyReports } from "@/lib/services/reports";

export default async function RelatoriosPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const params = await searchParams;
  const year = Number(params.year ?? new Date().getFullYear());
  const months = listMonthlyReports(year);
  const inventory = inventoryReport();

  return (
    <div>
      <PageHeader title="Relatórios" subtitle={`Ano ${year}`} />

      <form className="mb-6">
        <input
          type="number"
          name="year"
          defaultValue={year}
          min={2020}
          max={2100}
          className="rounded-lg border border-g-border px-3 py-2 text-sm"
        />
        <button type="submit" className="ml-2 rounded-full bg-g-blue px-4 py-2 text-sm text-white">
          Atualizar
        </button>
      </form>

      <Card className="mb-6 p-5">
        <h2 className="mb-2 font-medium">Estoque disponível</h2>
        <p className="text-sm text-g-text-secondary">
          {inventory.pieces} peças · custo {formatBRL(inventory.cost)} · venda{" "}
          {formatBRL(inventory.retail)}
        </p>
      </Card>

      <Card className="overflow-hidden">
        <table className={tableClass}>
          <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
            <tr>
              <th className="px-4 py-3">Mês</th>
              <th className="px-4 py-3 text-right">Vendas</th>
              <th className="px-4 py-3 text-right">Custo</th>
              <th className="px-4 py-3 text-right">Despesas</th>
              <th className="px-4 py-3 text-right">Lucro</th>
              <th className="px-4 py-3 text-right">Margem</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month} className="border-t border-g-border">
                <td className="px-4 py-3">{m.month}</td>
                <td className="px-4 py-3 text-right">{formatBRL(m.revenue)}</td>
                <td className="px-4 py-3 text-right">{formatBRL(m.cost)}</td>
                <td className="px-4 py-3 text-right">{formatBRL(m.expenses)}</td>
                <td className="px-4 py-3 text-right">{formatBRL(m.netProfit)}</td>
                <td className="px-4 py-3 text-right">
                  {(m.marginPct * 100).toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {months.length === 0 ? (
          <p className="p-8 text-center text-g-text-secondary">Sem movimento neste ano.</p>
        ) : null}
      </Card>
    </div>
  );
}