import { VenderForm } from "@/components/VenderForm";
import { PageHeader } from "@/components/ui";
import { listCardFeeRates } from "@/lib/services/card-fees";
import { listCustomersWithCredit } from "@/lib/services/customer-credits";
import { listCustomers } from "@/lib/services/customers";
import { listStock } from "@/lib/services/stock";

export default function VenderPage() {
  const customers = listCustomers();
  const availableStock = listStock({ status: "available" });
  const cardFeeRates = listCardFeeRates();
  const creditBalances = Object.fromEntries(
    listCustomersWithCredit().map((r) => [r.customer_id, r.balance]),
  );

  return (
    <div>
      <PageHeader title="Vendas" subtitle="Registrar venda e gerar recebíveis" />
      <VenderForm
        customers={customers}
        availableStock={availableStock}
        cardFeeRates={cardFeeRates}
        customerCreditBalances={creditBalances}
      />
    </div>
  );
}