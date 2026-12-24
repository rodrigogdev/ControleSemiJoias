import { Icon } from "@/components/Icon";
import { MonthPicker } from "@/components/MonthPicker";
import { StockBatchForm, StockItemForm } from "@/components/StockForms";
import { Card, PageHeader } from "@/components/ui";
import { todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { peekNextStockCode } from "@/lib/services/stock-codes";
import { getStockPurchasesForMonth, listStockCategories } from "@/lib/services/stock";

export default async function ComprasPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const purchaseMonth = params.month ?? todayISO().slice(0, 7);
  const monthPurchases = getStockPurchasesForMonth(purchaseMonth);
  const categoryOptions = listStockCategories();
  const nextCode = peekNextStockCode();
  const today = todayISO();

  return (
    <div>
      <PageHeader
        title="Compras"
        subtitle="Registre peças compradas dos fornecedores — entram no estoque disponível"
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-g-text-secondary">Compras no mês</p>
            <p className="mt-1 text-2xl font-normal">{formatBRL(monthPurchases.cost)}</p>
            <p className="mt-1 text-xs text-g-text-secondary">
              {monthPurchases.pieces} peça{monthPurchases.pieces === 1 ? "" : "s"} entraram
            </p>
          </div>
          <div className="flex items-center gap-3">
            <MonthPicker month={purchaseMonth} basePath="/compras" showLabel={false} />
            <span className="rounded-full bg-g-blue-surface p-2 text-g-blue">
              <Icon name="shopping_cart" className="text-[20px]" />
            </span>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 font-medium">Novo item</h2>
          <StockItemForm
            nextCode={nextCode}
            defaultEntryDate={today}
            categories={categoryOptions}
          />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-medium">Entrada por pedido</h2>
          <StockBatchForm defaultEntryDate={today} categories={categoryOptions} />
        </Card>
      </div>
    </div>
  );
}