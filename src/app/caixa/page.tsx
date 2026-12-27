import { cashAccountLabel, CASH_ACCOUNT_KEYS } from "@/lib/cash-accounts";
import { cashMovementValueClass } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import {
  getAccountBalances,
  listRecentMovements,
} from "@/lib/services/cash";
import { Card, PageHeader } from "@/components/ui";

export default function CaixaPage() {
  const balances = getAccountBalances();
  const movements = listRecentMovements(100);

  return (
    <div>
      <PageHeader
        title="Caixa"
        subtitle="Saldos por conta e movimentações"
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {CASH_ACCOUNT_KEYS.map((key) => (
          <Card key={key} className="p-5">
            <p className="text-sm text-g-text-secondary">{cashAccountLabel[key]}</p>
            <p className="mt-1 text-2xl font-normal">{formatBRL(balances[key])}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-g-border text-g-text-secondary">
            <tr>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Conta</th>
              <th className="px-4 py-3">Descrição</th>
              <th className="px-4 py-3 text-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((m) => (
              <tr key={m.id} className="border-t border-g-border">
                <td className="px-4 py-2">{m.movement_date}</td>
                <td className="px-4 py-2">{cashAccountLabel[m.account]}</td>
                <td className="px-4 py-2">{m.description ?? m.kind}</td>
                <td
                  className={`px-4 py-2 text-right ${cashMovementValueClass(m.kind, m.amount)}`}
                >
                  {formatBRL(m.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {movements.length === 0 ? (
          <p className="p-8 text-center text-g-text-secondary">Nenhuma movimentação.</p>
        ) : null}
      </Card>
    </div>
  );
}