import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerForm, DeleteCustomerButton } from "@/components/CustomerForm";
import { Badge, Card, PageHeader, tableClass } from "@/components/ui";
import { formatDateBR } from "@/lib/dates";
import { customerCreditKindLabel } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import {
  getCustomerCreditBalance,
  listCustomerCreditEntries,
} from "@/lib/services/customer-credits";
import { getCustomerPurchaseSummary } from "@/lib/services/customer-summary";
import { getCustomer } from "@/lib/services/customers";
import { listReceivables } from "@/lib/services/receivables";

export default async function ClienteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const customer = getCustomer(Number(id));
  if (!customer) {
    notFound();
  }

  const summary = getCustomerPurchaseSummary(customer.id);
  const creditBalance = getCustomerCreditBalance(customer.id);
  const creditEntries = listCustomerCreditEntries(customer.id, 20);
  const receivables = listReceivables({ customerId: customer.id, status: "all" });
  const activeSales = summary.sales.filter((s) => s.status === "active");
  const cancelledSales = summary.sales.filter((s) => s.status === "cancelled");

  return (
    <div>
      <PageHeader
        title={customer.name}
        subtitle={customer.phone}
        action={<DeleteCustomerButton id={customer.id} />}
      />

      <section className="mb-6">
        <h2 className="mb-3 text-base font-medium text-g-text">Resumo de compras</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-sm text-g-text-secondary">Total comprado</p>
            <p className="mt-1 text-2xl">{formatBRL(summary.totalPurchased)}</p>
            <p className="mt-1 text-xs text-g-text-secondary">
              {summary.salesCount} vendas · {summary.piecesCount} peças
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-g-text-secondary">Pago</p>
            <p className="mt-1 text-2xl text-g-green">{formatBRL(summary.totalPaid)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-g-text-secondary">Em aberto</p>
            <p className="mt-1 text-2xl text-[#b06000]">{formatBRL(summary.totalOpen)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-g-text-secondary">Crédito na loja</p>
            <p className="mt-1 text-2xl text-g-green">{formatBRL(creditBalance)}</p>
          </Card>
          <Card className="border-g-blue-surface bg-g-blue-surface/40 p-4">
            <p className="text-sm text-g-text-secondary">Situação</p>
            <p className="mt-2">
              {summary.totalOpen <= 0.01 ? (
                <Badge tone="green">Quitado</Badge>
              ) : summary.totalPaid > 0 ? (
                <Badge tone="amber">Parcialmente pago</Badge>
              ) : (
                <Badge tone="red">Nada pago</Badge>
              )}
            </p>
          </Card>
        </div>
      </section>

      <Card className="mb-6 overflow-hidden">
        <div className="border-b border-g-border px-4 py-3 font-medium">
          Vendas (pago × aberto)
        </div>
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
              <tr>
                <th className="px-4 py-3">Venda</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Pago</th>
                <th className="px-4 py-3 text-right">Aberto</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {activeSales.map((s) => (
                <tr key={s.id} className="border-t border-g-border">
                  <td className="px-4 py-3">
                    <Link href={`/vendas/${s.id}`} className="font-medium text-g-blue hover:underline">
                      #{s.id}
                    </Link>
                    <span className="ml-2 text-g-text-secondary">({s.item_count} itens)</span>
                  </td>
                  <td className="px-4 py-3">{formatDateBR(s.sale_date)}</td>
                  <td className="px-4 py-3 text-right">{formatBRL(s.gross_total)}</td>
                  <td className="px-4 py-3 text-right text-g-green">{formatBRL(s.paid)}</td>
                  <td className="px-4 py-3 text-right text-[#b06000]">{formatBRL(s.open)}</td>
                  <td className="px-4 py-3">
                    {s.open <= 0.01 ? (
                      <Badge tone="green">Pago</Badge>
                    ) : (
                      <Badge tone="amber">Aberto</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {activeSales.length === 0 ? (
            <p className="p-6 text-center text-g-text-secondary">Nenhuma compra registrada.</p>
          ) : null}
        </div>
        {cancelledSales.length > 0 ? (
          <div className="border-t border-g-border bg-[#f8f9fa] px-4 py-2 text-xs text-g-text-secondary">
            {cancelledSales.length} venda(s) cancelada(s) não entram no total comprado.
          </div>
        ) : null}
      </Card>

      <Card className="mb-6 overflow-hidden">
        <div className="border-b border-g-border px-4 py-3 font-medium">
          Todas as peças compradas
        </div>
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
              <tr>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Venda</th>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3 text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {summary.items.map((item, i) => (
                <tr key={`${item.sale_id}-${item.item_code}-${i}`} className="border-t border-g-border">
                  <td className="px-4 py-3">{formatDateBR(item.sale_date)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/vendas/${item.sale_id}`} className="text-g-blue hover:underline">
                      #{item.sale_id}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-medium">{item.item_code}</td>
                  <td className="px-4 py-3">{item.description}</td>
                  <td className="px-4 py-3 text-right">{formatBRL(item.sale_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {summary.items.length === 0 ? (
            <p className="p-6 text-center text-g-text-secondary">Nenhuma peça.</p>
          ) : null}
        </div>
      </Card>

      {creditEntries.length > 0 ? (
        <Card className="mb-6 overflow-hidden">
          <div className="border-b border-g-border px-4 py-3 font-medium">
            Movimentação de crédito
          </div>
          <table className={tableClass}>
            <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
              <tr>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3 text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {creditEntries.map((e) => (
                <tr key={e.id} className="border-t border-g-border">
                  <td className="px-4 py-3">{formatDateBR(e.entry_date)}</td>
                  <td className="px-4 py-3 text-g-text-secondary">
                    {customerCreditKindLabel[e.kind] ?? e.kind}
                  </td>
                  <td className="px-4 py-3">{e.description ?? "—"}</td>
                  <td
                    className={`px-4 py-3 text-right font-medium ${
                      e.amount >= 0 ? "text-g-green" : "text-g-red"
                    }`}
                  >
                    {formatBRL(e.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 font-medium">Editar cliente</h2>
          <CustomerForm customer={customer} />
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-g-border px-4 py-3 font-medium">Parcelas</div>
          <table className={tableClass}>
            <thead className="text-left text-g-text-secondary">
              <tr>
                <th className="px-4 py-2">Venda</th>
                <th className="px-4 py-2">Venc.</th>
                <th className="px-4 py-2 text-right">Valor</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {receivables.map((r) => (
                <tr key={r.id} className="border-t border-g-border">
                  <td className="px-4 py-2">
                    #{r.sale_id} · parc. {r.sequence}
                  </td>
                  <td className="px-4 py-2">{formatDateBR(r.due_date)}</td>
                  <td className="px-4 py-3 text-right">{formatBRL(r.amount)}</td>
                  <td className="px-4 py-2">
                    {r.status === "paid" ? (
                      <Badge tone="green">Pago</Badge>
                    ) : (
                      <Badge tone="amber">Aberto</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {receivables.length === 0 ? (
            <p className="p-4 text-center text-g-text-secondary">Sem parcelas.</p>
          ) : null}
        </Card>
      </div>

      <p className="mt-6 text-sm">
        <Link href="/clientes" className="text-g-blue hover:underline">
          ← Clientes
        </Link>
      </p>
    </div>
  );
}