import { CollapsibleCard } from "@/components/CollapsibleCard";
import { Icon } from "@/components/Icon";
import { MonthPicker } from "@/components/MonthPicker";
import { Badge, Card, LinkButton, PageHeader, tableClass } from "@/components/ui";
import { formatDateBR, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import {
  getStockBalanceAnalysis,
  type StockBalanceSituation,
} from "@/lib/services/stock-balance";
import {
  getStockPurchasesForMonth,
  getStockSummary,
  getStockSummaryByCategory,
  listStock,
} from "@/lib/services/stock";

export default async function EstoquePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string; month?: string; balanceMonths?: string }>;
}) {
  const params = await searchParams;
  const view = params.view === "all" ? "all" : "available";
  const purchaseMonth = params.month ?? todayISO().slice(0, 7);
  const balanceMonths =
    params.balanceMonths === "3" || params.balanceMonths === "12"
      ? Number(params.balanceMonths)
      : 6;
  const items = listStock({
    status: view === "all" ? "all" : "available",
    search: params.q,
  });
  const summary = getStockSummary();
  const monthPurchases = getStockPurchasesForMonth(purchaseMonth);
  const categorySummary = getStockSummaryByCategory();
  const balance = getStockBalanceAnalysis(balanceMonths);
  const estoqueExtraParams = {
    view: view === "all" ? "all" : undefined,
    q: params.q,
  };

  function estoqueHref(extra?: { view?: string; balanceMonths?: string }) {
    const sp = new URLSearchParams();
    sp.set("month", purchaseMonth);
    sp.set("balanceMonths", extra?.balanceMonths ?? String(balanceMonths));
    if (extra?.view === "all") {
      sp.set("view", "all");
    }
    if (params.q) {
      sp.set("q", params.q);
    }
    return `/estoque?${sp.toString()}`;
  }

  function balanceSituationTone(
    situation: StockBalanceSituation,
  ): "green" | "red" | "amber" | "neutral" {
    if (situation === "sem_estoque" || situation === "risco" || situation === "desbalanceado") {
      return "red";
    }
    if (situation === "repor" || situation === "excesso" || situation === "sem_giro") {
      return "amber";
    }
    if (situation === "ok") {
      return "green";
    }
    return "neutral";
  }

  function formatMonthsCover(value: number | null): string {
    if (value === null) {
      return "—";
    }
    const rounded = Math.round(value * 10) / 10;
    const text = String(rounded).replace(".", ",");
    return `~${text} ${rounded === 1 ? "mês" : "meses"}`;
  }

  const summaryCards = [
    {
      label: "Disponíveis",
      value: formatBRL(summary.available.cost),
      hint: `${summary.available.pieces} peça${summary.available.pieces === 1 ? "" : "s"}`,
      icon: "inventory_2",
    },
    {
      label: "Valor em venda",
      value: formatBRL(summary.available.retail),
      hint: `Margem pot. ${formatBRL(summary.available.margin)}`,
      icon: "sell",
    },
    {
      label: "Vendidos",
      value: String(summary.sold.pieces),
      hint: `Preço cadastro ${formatBRL(summary.sold.retail)}`,
      icon: "shopping_bag",
    },
    {
      label: "Catálogo total",
      value: String(summary.total.pieces),
      hint: `${summary.available.pieces} disp. · ${summary.sold.pieces} vend.`,
      icon: "dataset",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Estoque"
        subtitle={view === "all" ? "Catálogo completo" : "Peças disponíveis"}
        action={
          <LinkButton href="/compras" variant="secondary">
            Registrar compra
          </LinkButton>
        }
      />

      <section className="mb-6">
        <h2 className="mb-3 text-base font-medium text-g-text">Resumo</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {summaryCards.map((card) => (
            <Card key={card.label} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-g-text-secondary">{card.label}</p>
                  <p className="mt-1 text-2xl font-normal">{card.value}</p>
                  <p className="mt-1 text-xs text-g-text-secondary">{card.hint}</p>
                </div>
                <span className="rounded-full bg-g-blue-surface p-2 text-g-blue">
                  <Icon name={card.icon} className="text-[20px]" />
                </span>
              </div>
            </Card>
          ))}
          <Card className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-g-text-secondary">Compras no mês</p>
                <div className="mt-2">
                  <MonthPicker
                    month={purchaseMonth}
                    basePath="/estoque"
                    showLabel={false}
                    extraParams={estoqueExtraParams}
                    className="w-full max-w-full rounded-lg border border-g-border bg-g-surface px-2 py-1.5 text-sm text-g-text"
                  />
                </div>
                <p className="mt-2 text-2xl font-normal">{formatBRL(monthPurchases.cost)}</p>
                <p className="mt-1 text-xs text-g-text-secondary">
                  {monthPurchases.pieces} peça{monthPurchases.pieces === 1 ? "" : "s"} entraram
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-g-blue-surface p-2 text-g-blue">
                <Icon name="shopping_cart" className="text-[20px]" />
              </span>
            </div>
          </Card>
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 text-base font-medium text-g-text">Resumo por categoria</h2>
        <CollapsibleCard
          title="Estoque disponível por categoria"
          subtitle={`${categorySummary.length} categorias · ${summary.available.pieces} peças`}
          defaultOpen={false}
        >
          {categorySummary.length === 0 ? (
            <p className="p-8 text-center text-sm text-g-text-secondary">
              Nenhuma peça disponível.
            </p>
          ) : (
            <table className={tableClass}>
              <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
                <tr>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3 text-right">Peças</th>
                  <th className="px-4 py-3 text-right">Custo</th>
                  <th className="px-4 py-3 text-right">Valor venda</th>
                </tr>
              </thead>
              <tbody>
                {categorySummary.map((row) => (
                  <tr key={row.category} className="border-t border-g-border">
                    <td className="px-4 py-3 font-medium">{row.category}</td>
                    <td className="px-4 py-3 text-right">{row.pieces}</td>
                    <td className="px-4 py-3 text-right">{formatBRL(row.cost)}</td>
                    <td className="px-4 py-3 text-right">{formatBRL(row.retail)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-g-border bg-[#f8f9fa] text-sm font-medium">
                <tr>
                  <td className="px-4 py-3">Total</td>
                  <td className="px-4 py-3 text-right">{summary.available.pieces}</td>
                  <td className="px-4 py-3 text-right">{formatBRL(summary.available.cost)}</td>
                  <td className="px-4 py-3 text-right">{formatBRL(summary.available.retail)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </CollapsibleCard>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 text-base font-medium text-g-text">Análise de equilíbrio</h2>
        <CollapsibleCard
          title="Demanda vs estoque disponível"
          subtitle={
            balance.alertCount > 0
              ? `Últimos ${balanceMonths} meses · ${balance.alertCount} categoria${balance.alertCount === 1 ? "" : "s"} para atenção`
              : `Últimos ${balanceMonths} meses · estoque alinhado às vendas`
          }
          defaultOpen={false}
        >
          <div className="flex flex-wrap items-center gap-2 border-b border-g-border px-5 py-3 text-sm">
            <span className="text-g-text-secondary">Período:</span>
            {(["3", "6", "12"] as const).map((m) => (
              <a
                key={m}
                href={estoqueHref({ balanceMonths: m })}
                className={`rounded-full px-3 py-1 ${String(balanceMonths) === m ? "bg-g-blue-surface text-g-blue" : "border border-g-border"}`}
              >
                {m} meses
              </a>
            ))}
          </div>
          <p className="border-b border-g-border px-5 py-3 text-sm text-g-text-secondary">
            Compara a participação nas vendas com a participação no estoque disponível. Índice 100%
            = proporcional. Cobertura estima por quantos meses o estoque atual sustenta o ritmo de
            vendas no período.
          </p>
          {balance.rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-g-text-secondary">Sem dados para analisar.</p>
          ) : (
            <table className={tableClass}>
              <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
                <tr>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3 text-right">Vendidas</th>
                  <th className="px-4 py-3 text-right">% vendas</th>
                  <th className="px-4 py-3 text-right">Disponível</th>
                  <th className="px-4 py-3 text-right">% estoque</th>
                  <th className="px-4 py-3 text-right">Cobertura</th>
                  <th className="px-4 py-3 text-right">Índice</th>
                  <th className="px-4 py-3">Situação</th>
                </tr>
              </thead>
              <tbody>
                {balance.rows.map((row) => (
                  <tr key={row.category} className="border-t border-g-border">
                    <td className="px-4 py-3 font-medium">{row.category}</td>
                    <td className="px-4 py-3 text-right">{row.soldPieces}</td>
                    <td className="px-4 py-3 text-right">{row.soldSharePercent}%</td>
                    <td className="px-4 py-3 text-right">{row.availablePieces}</td>
                    <td className="px-4 py-3 text-right">{row.stockSharePercent}%</td>
                    <td className="px-4 py-3 text-right">{formatMonthsCover(row.monthsCover)}</td>
                    <td className="px-4 py-3 text-right">
                      {row.balanceIndexPercent !== null ? `${row.balanceIndexPercent}%` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={balanceSituationTone(row.situation)}>{row.situationLabel}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CollapsibleCard>
      </section>

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <a
          href={estoqueHref()}
          className={`rounded-full px-4 py-2 ${view === "available" ? "bg-g-blue-surface text-g-blue" : "border border-g-border"}`}
        >
          Disponível
        </a>
        <a
          href={estoqueHref({ view: "all" })}
          className={`rounded-full px-4 py-2 ${view === "all" ? "bg-g-blue-surface text-g-blue" : "border border-g-border"}`}
        >
          Todos
        </a>
      </div>

      <form className="mb-4">
        <input
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Buscar código, descrição, fornecedor..."
          className="w-full max-w-md rounded-lg border border-g-border bg-g-surface px-3 py-2 text-sm"
        />
        <input type="hidden" name="month" value={purchaseMonth} />
        <input type="hidden" name="balanceMonths" value={balanceMonths} />
        {view === "all" ? <input type="hidden" name="view" value="all" /> : null}
      </form>

      <Card className="mb-6 overflow-hidden">
        <table className={tableClass}>
          <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
            <tr>
              <th className="px-4 py-3">Código</th>
              <th className="px-4 py-3">Categoria</th>
              <th className="px-4 py-3">Descrição</th>
              <th className="px-4 py-3">Pedido</th>
              <th className="px-4 py-3">Fornecedor</th>
              <th className="px-4 py-3">Entrada</th>
              <th className="px-4 py-3 text-right">Custo</th>
              <th className="px-4 py-3 text-right">Venda</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-g-border">
                <td className="px-4 py-2 font-medium">{item.code}</td>
                <td className="px-4 py-2">{item.category ?? "—"}</td>
                <td className="px-4 py-2">{item.description}</td>
                <td className="px-4 py-2">{item.order_number ?? "—"}</td>
                <td className="px-4 py-2">{item.supplier ?? "—"}</td>
                <td className="px-4 py-2">{formatDateBR(item.entry_date)}</td>
                <td className="px-4 py-2 text-right">{formatBRL(item.purchase_price)}</td>
                <td className="px-4 py-2 text-right">{formatBRL(item.sale_price)}</td>
                <td className="px-4 py-2">
                  {item.status === "available" ? (
                    <Badge tone="green">Disponível</Badge>
                  ) : (
                    <Badge tone="neutral">Vendido #{item.sale_id}</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {items.length === 0 ? (
          <p className="p-8 text-center text-g-text-secondary">Nenhum item.</p>
        ) : null}
      </Card>
    </div>
  );
}