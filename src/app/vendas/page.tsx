import Link from "next/link";
import { MonthPicker } from "@/components/MonthPicker";
import { Badge, Card, PageHeader, tableClass } from "@/components/ui";
import { formatDateBR, formatMonthYear, todayISO } from "@/lib/dates";
import { modalityLabel } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import { getSalesPeriodSummary, listSales } from "@/lib/services/sales";

export default async function VendasPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; month?: string }>;
}) {
  const params = await searchParams;
  const month = params.month ?? todayISO().slice(0, 7);
  const showCancelled = params.status === "cancelled";

  const summary = getSalesPeriodSummary(month);
  const sales = listSales({
    month,
    status: showCancelled ? "cancelled" : "active",
  });

  const periodLabel = formatMonthYear(month);

  return (
    <div>
      <PageHeader
        title="Relatório de Vendas"
        subtitle={`Resumo de ${periodLabel}`}
      />

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <MonthPicker
          month={month}
          status={showCancelled ? "cancelled" : undefined}
          basePath="/vendas"
        />
        <div className="flex gap-2 text-sm">
          <Link
            href={`/vendas?month=${month}`}
            className={`rounded-full px-4 py-2 ${
              !showCancelled
                ? "bg-g-blue-surface font-medium text-g-blue"
                : "border border-g-border text-g-text-secondary"
            }`}
          >
            Ativas
          </Link>
          <Link
            href={`/vendas?month=${month}&status=cancelled`}
            className={`rounded-full px-4 py-2 ${
              showCancelled
                ? "bg-g-blue-surface font-medium text-g-blue"
                : "border border-g-border text-g-text-secondary"
            }`}
          >
            Canceladas
          </Link>
        </div>
      </div>

      {!showCancelled ? (
        <section className="mb-6">
          <h2 className="mb-3 text-base font-medium">Resumo do período</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4">
              <p className="text-sm text-g-text-secondary">Total vendido</p>
              <p className="mt-1 text-2xl">{formatBRL(summary.revenue)}</p>
              <p className="mt-1 text-xs text-g-text-secondary">
                {summary.salesCount} vendas · {summary.pieces} peças
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-sm text-g-text-secondary">Lucro (peças)</p>
              <p className="mt-1 text-2xl">{formatBRL(summary.margin)}</p>
              <p className="mt-1 text-xs text-g-text-secondary">
                Custo {formatBRL(summary.cost)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-sm text-g-text-secondary">Recebido (pago)</p>
              <p className="mt-1 text-2xl text-g-green">{formatBRL(summary.totalPaid)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-sm text-g-text-secondary">Em aberto</p>
              <p className="mt-1 text-2xl text-[#b06000]">{formatBRL(summary.totalOpen)}</p>
              {summary.cancelledCount > 0 ? (
                <p className="mt-1 text-xs text-g-text-secondary">
                  {summary.cancelledCount} cancelada(s) no mês
                </p>
              ) : null}
            </Card>
          </div>
        </section>
      ) : (
        <Card className="mb-6 p-4">
          <p className="text-sm text-g-text-secondary">
            {summary.cancelledCount} venda(s) cancelada(s) em {periodLabel}
          </p>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-g-border px-4 py-3 text-sm text-g-text-secondary">
          Listagem · {periodLabel}
        </div>
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Modalidade</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr
                  key={s.id}
                  className="border-t border-g-border hover:bg-g-blue-surface/40"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/vendas/${s.id}`}
                      className="font-medium text-g-blue hover:underline"
                    >
                      {s.id}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{formatDateBR(s.sale_date)}</td>
                  <td className="px-4 py-3">{s.customer_name}</td>
                  <td className="px-4 py-3">{modalityLabel[s.modality]}</td>
                  <td className="px-4 py-3 text-right">{formatBRL(s.gross_total)}</td>
                  <td className="px-4 py-3">
                    {s.status === "cancelled" ? (
                      <Badge tone="red">Cancelada</Badge>
                    ) : (
                      <Badge tone="green">Ativa</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {sales.length === 0 ? (
            <p className="p-8 text-center text-g-text-secondary">
              Nenhuma venda neste período.
            </p>
          ) : null}
        </div>
      </Card>
    </div>
  );
}