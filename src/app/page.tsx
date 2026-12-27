import { Icon } from "@/components/Icon";
import { Badge, Card, LinkButton, PageHeader } from "@/components/ui";
import { CASH_ACCOUNT_KEYS } from "@/lib/cash-accounts";
import { formatDateBR, todayISO } from "@/lib/dates";
import { formatBRL, roundMoney } from "@/lib/money";
import { getAccountBalances } from "@/lib/services/cash";
import { getCustomersWithPending } from "@/lib/services/customers";
import { receivablesSummary } from "@/lib/services/receivables";
import { monthlyProfitReport } from "@/lib/services/reports";
import { salesStatsForMonth } from "@/lib/services/sales";

export default function HomePage() {
  const month = todayISO().slice(0, 7);
  const sales = salesStatsForMonth(month);
  const profit = monthlyProfitReport(month);
  const recv = receivablesSummary();
  const pendingClients = getCustomersWithPending();
  const cashBalances = getAccountBalances();
  const cashTotal = roundMoney(
    CASH_ACCOUNT_KEYS.reduce((s, k) => s + cashBalances[k], 0),
  );
  const cashHint = `Cartão ${formatBRL(cashBalances.card)} · PIX ${formatBRL(cashBalances.pix)} · Dinheiro ${formatBRL(cashBalances.wallet)}`;

  const stats = [
    {
      label: "Vendas no mês",
      value: formatBRL(sales.revenue),
      hint: `${sales.sales_count} vendas · ${sales.pieces} peças`,
      icon: "shopping_bag",
    },
    {
      label: "Lucro líquido",
      value: formatBRL(profit.netProfit),
      hint: `Margem ${(profit.marginPct * 100).toFixed(1)}%`,
      icon: "trending_up",
    },
    {
      label: "A receber",
      value: formatBRL(recv.openTotal),
      hint: `${pendingClients.count} clientes com saldo`,
      icon: "schedule",
    },
    {
      label: "Caixa",
      value: formatBRL(cashTotal),
      hint: cashHint,
      icon: "account_balance_wallet",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Início"
        subtitle={`Resumo operacional · ${formatDateBR(todayISO()).slice(3)}`}
        action={
          <LinkButton href="/vender">
            <Icon name="add" className="text-[18px]" />
            Nova venda
          </LinkButton>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-g-text-secondary">{s.label}</p>
                <p className="mt-1 text-2xl font-normal">{s.value}</p>
                <p className="mt-1 text-xs text-g-text-secondary">{s.hint}</p>
              </div>
              <span className="rounded-full bg-g-blue-surface p-2 text-g-blue">
                <Icon name={s.icon} />
              </span>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium">Pendências</h2>
            {recv.overdueCount > 0 ? (
              <Badge tone="red">{recv.overdueCount} vencidas</Badge>
            ) : (
              <Badge tone="green">Em dia</Badge>
            )}
          </div>
          <p className="text-sm text-g-text-secondary">
            Total em aberto: <strong className="text-g-text">{formatBRL(recv.openTotal)}</strong>
          </p>
          <p className="mt-2 text-sm text-g-text-secondary">
            Vencidas: {formatBRL(recv.overdueTotal)}
          </p>
          <div className="mt-4">
            <LinkButton href="/recebimentos" variant="secondary">
              Ver recebimentos
            </LinkButton>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-base font-medium">Atalhos</h2>
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/estoque" variant="secondary">
              Estoque
            </LinkButton>
            <LinkButton href="/clientes" variant="secondary">
              Clientes
            </LinkButton>
            <LinkButton href="/despesas" variant="secondary">
              Despesa
            </LinkButton>
            <LinkButton href="/caixa" variant="secondary">
              Caixa
            </LinkButton>
            <LinkButton href="/relatorios" variant="secondary">
              Relatórios
            </LinkButton>
          </div>
        </Card>
      </div>
    </div>
  );
}