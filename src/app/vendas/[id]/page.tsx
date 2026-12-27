import Link from "next/link";
import { notFound } from "next/navigation";
import { ReceivableActions } from "@/components/ReceivableActions";
import { SaleActions } from "@/components/SaleActions";
import { Badge, Card, PageHeader, tableClass } from "@/components/ui";
import { formatDateBR, todayISO } from "@/lib/dates";
import { cardSettlementLabel, modalityLabel } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import { getSaleDetail } from "@/lib/services/sales";

export default async function VendaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sale = getSaleDetail(Number(id));
  if (!sale) {
    notFound();
  }

  const hasPaid = sale.receivables.some((r) => r.status === "paid");
  const canEdit = sale.status === "active";
  const canCancel = sale.status === "active" && !hasPaid;
  const today = todayISO();

  return (
    <div>
      <PageHeader
        title={`Venda #${sale.id}`}
        subtitle={`${sale.customer_name} · ${formatDateBR(sale.sale_date)}`}
        action={
          <SaleActions saleId={sale.id} canCancel={canCancel} canEdit={canEdit} />
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone="blue">{modalityLabel[sale.modality]}</Badge>
        {sale.status === "cancelled" ? <Badge tone="red">Cancelada</Badge> : null}
        {sale.modality === "cartao" ? (
          <Badge tone="neutral">
            {sale.card_installments}x · {cardSettlementLabel(sale.card_settlement)}
          </Badge>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="border-b border-g-border px-4 py-3 font-medium">Itens</div>
          <table className={tableClass}>
            <thead className="text-left text-g-text-secondary">
              <tr>
                <th className="px-4 py-2">Código</th>
                <th className="px-4 py-2">Descrição</th>
                <th className="px-4 py-2 text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {sale.lines.map((l) => (
                <tr key={l.id} className="border-t border-g-border">
                  <td className="px-4 py-2">{l.item_code}</td>
                  <td className="px-4 py-2">{l.description}</td>
                  <td className="px-4 py-2 text-right">{formatBRL(l.sale_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t border-g-border px-4 py-3 text-right text-base">
            Total {formatBRL(sale.gross_total)}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-g-border px-4 py-3 font-medium">Recebíveis</div>
          <ul className="divide-y divide-g-border">
            {sale.receivables.map((r) => {
              const overdue = r.status === "open" && r.due_date < today;
              return (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div>
                    <p>
                      Parcela {r.sequence} · {formatBRL(r.amount)}
                    </p>
                    <p className="text-g-text-secondary">Venc. {formatDateBR(r.due_date)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.status === "paid" ? (
                      <Badge tone="green">Recebido</Badge>
                    ) : overdue ? (
                      <Badge tone="red">Vencida</Badge>
                    ) : (
                      <Badge tone="amber">Aberta</Badge>
                    )}
                    {sale.status === "active" ? (
                      <ReceivableActions
                        id={r.id}
                        status={r.status}
                        saleModality={sale.modality}
                        defaultReceiveAccount={sale.receive_account}
                      />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {sale.net_total !== sale.gross_total ? (
            <p className="border-t border-g-border px-4 py-2 text-sm text-g-text-secondary">
              Líquido (após taxa): {formatBRL(sale.net_total)}
            </p>
          ) : null}
        </Card>
      </div>

      <p className="mt-6 text-sm">
        <Link href="/vendas" className="text-g-blue hover:underline">
          ← Voltar para vendas
        </Link>
      </p>
    </div>
  );
}