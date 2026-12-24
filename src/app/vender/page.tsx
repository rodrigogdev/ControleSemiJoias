import { VenderForm } from "@/components/VenderForm";
import { PageHeader } from "@/components/ui";
import { listCustomers } from "@/lib/services/customers";
import { listStock } from "@/lib/services/stock";

export default function VenderPage() {
  const customers = listCustomers();
  const availableStock = listStock({ status: "available" });

  return (
    <div>
      <PageHeader title="Vendas" subtitle="Registrar venda e gerar recebíveis" />
      <VenderForm customers={customers} availableStock={availableStock} />
    </div>
  );
}