import Link from "next/link";
import { notFound } from "next/navigation";
import { EditSaleForm } from "@/components/EditSaleForm";
import { PageHeader } from "@/components/ui";
import { listCustomers } from "@/lib/services/customers";
import { getSaleDetail } from "@/lib/services/sales";
import { listStock } from "@/lib/services/stock";

export default async function EditarVendaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sale = getSaleDetail(Number(id));
  if (!sale || sale.status === "cancelled") {
    notFound();
  }

  const available = listStock({ status: "available" });
  const inSaleIds = new Set(
    sale.lines.map((l) => l.stock_item_id).filter(Boolean) as number[],
  );
  const soldInSale = listStock({ status: "all" }).filter(
    (s) => s.status === "sold" && inSaleIds.has(s.id),
  );
  const stockOptions = [...available, ...soldInSale];
  const paymentLocked = sale.receivables.some((r) => r.status === "paid");

  return (
    <div>
      <PageHeader title={`Editar venda #${sale.id}`} />
      <EditSaleForm
        sale={sale}
        customers={listCustomers()}
        stockOptions={stockOptions}
        paymentLocked={paymentLocked}
      />
      <p className="mt-6 text-sm">
        <Link href={`/vendas/${sale.id}`} className="text-g-blue hover:underline">
          Cancelar edição
        </Link>
      </p>
    </div>
  );
}