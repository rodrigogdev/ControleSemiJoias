import { WarrantyExchangeForm } from "@/components/WarrantyExchangeForm";
import { PageHeader } from "@/components/ui";
import { listCardFeeRates } from "@/lib/services/card-fees";
import { listCustomers } from "@/lib/services/customers";
import { listStock } from "@/lib/services/stock";

export default function GarantiaPage() {
  const customers = listCustomers();
  const availableStock = listStock({ status: "available" });
  const cardFeeRates = listCardFeeRates();

  return (
    <div>
      <PageHeader
        title="Garantia / troca"
        subtitle="Devolução por defeito, novo item e ajuste financeiro"
      />
      <WarrantyExchangeForm
        customers={customers}
        availableStock={availableStock}
        cardFeeRates={cardFeeRates}
      />
    </div>
  );
}