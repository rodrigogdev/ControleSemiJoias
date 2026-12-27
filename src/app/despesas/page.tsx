import { AccountTransferForm } from "@/components/AccountTransferForm";
import { CollapsibleCard } from "@/components/CollapsibleCard";
import { ExpenseForm, ExpenseRowActions } from "@/components/ExpenseForm";
import { cashAccountLabel } from "@/lib/cash-accounts";
import { formatDateBR, todayISO } from "@/lib/dates";
import { cashMovementKindLabel, cashMovementValueClass } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import { listCashMovementsForMonth } from "@/lib/services/cash";
import { Card, PageHeader, tableClass } from "@/components/ui";

export default async function DespesasPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = params.month ?? todayISO().slice(0, 7);
  const movements = listCashMovementsForMonth(month);

  return (
    <div>
      <PageHeader
        title="Despesas"
        subtitle="Despesas, compras e movimentações do caixa"
      />

      <CollapsibleCard title="Transferir entre contas" defaultOpen={false}>
        <div className="p-5">
          <AccountTransferForm />
        </div>
      </CollapsibleCard>

      <Card className="mb-6 p-5">
        <h2 className="mb-4 font-medium">Nova despesa</h2>
        <ExpenseForm />
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-g-border px-4 py-4">
          <h2 className="font-medium">Fluxo de caixa</h2>
          <form className="flex items-end gap-3">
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
        </div>
        <table className={tableClass}>
          <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
            <tr>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Conta</th>
              <th className="px-4 py-3">Descrição</th>
              <th className="px-4 py-3 text-right">Valor</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {movements.map((m) => (
              <tr key={m.id} className="border-t border-g-border">
                <td className="px-4 py-3">{formatDateBR(m.movement_date)}</td>
                <td className="px-4 py-3 text-g-text-secondary">
                  {cashMovementKindLabel[m.kind] ?? m.kind}
                </td>
                <td className="px-4 py-3">{cashAccountLabel[m.account]}</td>
                <td className="px-4 py-3">{m.description ?? "—"}</td>
                <td
                  className={`px-4 py-3 text-right ${cashMovementValueClass(m.kind, m.amount)}`}
                >
                  {formatBRL(m.amount)}
                </td>
                <td className="px-4 py-3">
                  {m.expense_id ? <ExpenseRowActions id={m.expense_id} /> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {movements.length === 0 ? (
          <p className="p-8 text-center text-g-text-secondary">
            Nenhuma movimentação neste mês.
          </p>
        ) : null}
      </Card>
    </div>
  );
}