import { ExpenseForm, ExpenseRowActions } from "@/components/ExpenseForm";
import { Card, PageHeader, tableClass } from "@/components/ui";
import { formatDateBR, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { expensesTotalForMonth, listExpenses } from "@/lib/services/expenses";

export default async function DespesasPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = params.month ?? todayISO().slice(0, 7);
  const expenses = listExpenses(month);
  const total = expensesTotalForMonth(month);

  return (
    <div>
      <PageHeader
        title="Despesas"
        subtitle="Somente despesas do negócio"
      />

      <form className="mb-4 flex items-end gap-3">
        <label className="text-sm text-g-text-secondary">
          Mês
          <input
            type="month"
            name="month"
            defaultValue={month}
            className="ml-2 rounded-lg border border-g-border px-3 py-2"
          />
        </label>
        <button
          type="submit"
          className="rounded-full bg-g-blue px-4 py-2 text-sm text-white"
        >
          Filtrar
        </button>
      </form>

      <Card className="mb-4 p-4">
        <p className="text-sm text-g-text-secondary">Total do mês</p>
        <p className="text-2xl">{formatBRL(total)}</p>
      </Card>

      <Card className="mb-6 overflow-hidden">
        <table className={tableClass}>
          <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
            <tr>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Descrição</th>
              <th className="px-4 py-3">Pagamento</th>
              <th className="px-4 py-3 text-right">Valor</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id} className="border-t border-g-border">
                <td className="px-4 py-3">{formatDateBR(e.expense_date)}</td>
                <td className="px-4 py-3">{e.description}</td>
                <td className="px-4 py-3">{e.payment_method}</td>
                <td className="px-4 py-3 text-right">{formatBRL(e.amount)}</td>
                <td className="px-4 py-3">
                  <ExpenseRowActions id={e.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 font-medium">Nova despesa</h2>
        <ExpenseForm />
      </Card>
    </div>
  );
}