import Link from "next/link";
import { Suspense } from "react";
import { AReceberShell } from "@/components/AReceberShell";
import { RecebimentosCustomerFilter } from "@/components/RecebimentosCustomerFilter";
import { ReceivableActions } from "@/components/ReceivableActions";
import { Badge, Card, PageHeader, tableClass } from "@/components/ui";
import { formatDateBR, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { ManualPaymentForm } from "@/components/ManualPaymentForm";
import {
  listCustomerOpenBalances,
  listReceivables,
  receivablesSummary,
} from "@/lib/services/receivables";
import type { SaleModality } from "@/lib/types";

export default async function RecebimentosPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; ar?: string }>;
}) {
  const params = await searchParams;
  const summary = receivablesSummary();
  const customerBalances = listCustomerOpenBalances();
  const today = todayISO();
  const arTab = params.ar === "saldo" ? "saldo" : "parcelas";
  const view =
    params.filter === "paid"
      ? "paid"
      : params.filter === "overdue"
        ? "overdue"
        : "open";
  const qRaw = params.q?.trim() ?? "";
  const q = qRaw.length >= 3 ? qRaw : "";
  const qLower = q.toLowerCase();
  const filteredBalances = q
    ? customerBalances.filter((b) => b.customer_name.toLowerCase().includes(qLower))
    : customerBalances;
  const items = listReceivables({
    status: view === "paid" ? "paid" : "open",
    overdue: view === "overdue",
    customerQuery: q || undefined,
  });

  function pillClass(active: boolean) {
    return `rounded-full px-4 py-2 text-sm ${
      active ? "bg-g-blue text-white" : "border border-g-border bg-g-surface"
    }`;
  }

  function mainTabClass(active: boolean) {
    return `border-b-2 px-4 py-3 text-sm font-medium -mb-px transition-colors ${
      active
        ? "border-g-blue text-g-blue"
        : "border-transparent text-g-text-secondary hover:border-g-border hover:text-g-text"
    }`;
  }

  function baseParams() {
    const sp = new URLSearchParams();
    if (view === "overdue") {
      sp.set("filter", "overdue");
    } else if (view === "paid") {
      sp.set("filter", "paid");
    }
    if (q) {
      sp.set("q", q);
    }
    if (arTab === "saldo") {
      sp.set("ar", "saldo");
    }
    return sp;
  }

  function tabHref(nextView: "open" | "overdue" | "paid") {
    const sp = baseParams();
    if (nextView === "overdue") {
      sp.set("filter", "overdue");
    } else if (nextView === "paid") {
      sp.set("filter", "paid");
    } else {
      sp.delete("filter");
    }
    const qs = sp.toString();
    return `/recebimentos${qs ? `?${qs}` : ""}`;
  }

  function arHref(tab: "parcelas" | "saldo") {
    const sp = baseParams();
    if (tab === "saldo") {
      sp.set("ar", "saldo");
    } else {
      sp.delete("ar");
    }
    const qs = sp.toString();
    return `/recebimentos${qs ? `?${qs}` : ""}`;
  }

  const viewLabel =
    view === "paid" ? "Recebidas" : view === "overdue" ? "Vencidas" : "Abertas";

  const aReceberSubtitle =
    arTab === "saldo"
      ? `${filteredBalances.length} cliente${filteredBalances.length === 1 ? "" : "s"} com saldo`
      : `${viewLabel} · ${items.length} registro${items.length === 1 ? "" : "s"}`;

  return (
    <div>
      <PageHeader title="Recebimentos" subtitle="Marque parcelas como recebidas" />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-g-text-secondary">Em aberto</p>
          <p className="text-xl">{formatBRL(summary.openTotal)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-g-text-secondary">Vencidas</p>
          <p className="text-xl">{formatBRL(summary.overdueTotal)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-g-text-secondary">Recebido no mês</p>
          <p className="text-xl">{formatBRL(summary.receivedThisMonth)}</p>
        </Card>
      </div>

      <Card className="mb-6 p-5">
        <h2 className="mb-1 text-base font-medium">Pagamento manual</h2>
        <p className="mb-4 text-sm text-g-text-secondary">
          Informe quanto o cliente pagou; o valor abate do saldo em aberto (útil no
          combinado e em acertos parciais).
        </p>
        <ManualPaymentForm balances={customerBalances} />
      </Card>

      <AReceberShell subtitle={aReceberSubtitle}>
        <div className="border-b border-g-border px-5 py-4">
          <p className="mb-2 text-xs font-medium text-g-text-secondary">Cliente</p>
          <Suspense
            fallback={
              <div className="h-10 max-w-md animate-pulse rounded-lg border border-g-border bg-g-surface" />
            }
          >
            <RecebimentosCustomerFilter />
          </Suspense>
        </div>

        <nav
          className="flex border-b border-g-border px-5"
          aria-label="À receber"
        >
          <Link href={arHref("parcelas")} className={mainTabClass(arTab === "parcelas")}>
            Parcelas
          </Link>
          <Link href={arHref("saldo")} className={mainTabClass(arTab === "saldo")}>
            Saldo Aberto
          </Link>
        </nav>

        {arTab === "parcelas" ? (
          <div className="border-b border-g-border bg-[#f8f9fa] px-5 py-3">
            <p className="mb-2 text-xs font-medium text-g-text-secondary">Status</p>
            <div className="flex flex-wrap gap-2">
              <Link href={tabHref("open")} className={pillClass(view === "open")}>
                Abertas
              </Link>
              <Link href={tabHref("overdue")} className={pillClass(view === "overdue")}>
                Vencidas
              </Link>
              <Link href={tabHref("paid")} className={pillClass(view === "paid")}>
                Recebidas
              </Link>
            </div>
          </div>
        ) : null}

        {arTab === "parcelas" ? (
          <>
            <table className={tableClass}>
              <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
                <tr>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Venda</th>
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const overdue = r.status === "open" && r.due_date < today;
                  return (
                    <tr key={r.id} className="border-t border-g-border">
                      <td className="px-4 py-3">
                        <Link
                          href={`/clientes/${r.customer_id}`}
                          className="text-g-blue hover:underline"
                        >
                          {r.customer_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/vendas/${r.sale_id}`} className="hover:underline">
                          #{r.sale_id}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{formatDateBR(r.due_date)}</td>
                      <td className="px-4 py-3 text-right">{formatBRL(r.amount)}</td>
                      <td className="px-4 py-3">
                        {r.status === "paid" ? (
                          <Badge tone="green">Recebido</Badge>
                        ) : overdue ? (
                          <Badge tone="red">Vencida</Badge>
                        ) : (
                          <Badge tone="amber">Aberta</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <ReceivableActions
                          id={r.id}
                          status={r.status}
                          saleModality={r.modality as SaleModality}
                          defaultReceiveAccount={r.receive_account}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {items.length === 0 ? (
              <p className="p-8 text-center text-g-text-secondary">
                {q ? `Nenhum registro para "${q}".` : "Nenhum registro."}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <table className={tableClass}>
              <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
                <tr>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {filteredBalances.map((b) => (
                  <tr key={b.customer_id} className="border-t border-g-border">
                    <td className="px-4 py-3">
                      <Link
                        href={`/clientes/${b.customer_id}`}
                        className="text-g-blue hover:underline"
                      >
                        {b.customer_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">
                      {formatBRL(b.open_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredBalances.length === 0 ? (
              <p className="p-8 text-center text-g-text-secondary">
                {q
                  ? `Nenhum cliente para "${q}".`
                  : "Nenhum cliente com saldo em aberto."}
              </p>
            ) : null}
          </>
        )}
      </AReceberShell>
    </div>
  );
}