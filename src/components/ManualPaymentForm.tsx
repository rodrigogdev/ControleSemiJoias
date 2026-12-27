"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { registerManualPaymentAction } from "@/app/actions";
import { Button, Field } from "@/components/ui";
import { todayISO } from "@/lib/dates";
import { cashAccountLabel, type ReceiveAccountKey } from "@/lib/cash-accounts";
import { formatBRL } from "@/lib/money";
import type { CustomerOpenBalance } from "@/lib/services/receivables";

const inputClass =
  "w-full rounded-lg border border-g-border bg-g-surface px-3 py-2 text-sm outline-none focus:border-g-blue";

export function ManualPaymentForm({
  balances,
}: {
  balances: CustomerOpenBalance[];
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState<number | "">("");
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState(todayISO());
  const [receiveAccount, setReceiveAccount] = useState<ReceiveAccountKey>("pix");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selected = balances.find((b) => b.customer_id === customerId);

  async function submit() {
    if (!customerId) {
      setError("Selecione um cliente.");
      return;
    }
    const value = Number(String(amount).replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) {
      setError("Informe um valor válido.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await registerManualPaymentAction({
      customerId: Number(customerId),
      amount: value,
      paidAt,
      receiveAccount,
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setAmount("");
    setCustomerId("");
    router.refresh();
  }

  if (balances.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Cliente">
          <select
            className={inputClass}
            value={customerId}
            onChange={(e) =>
              setCustomerId(e.target.value ? Number(e.target.value) : "")
            }
          >
            <option value="">Selecione…</option>
            {balances.map((b) => (
              <option key={b.customer_id} value={b.customer_id}>
                {b.customer_name} · saldo {formatBRL(b.open_total)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Conta">
          <select
            className={inputClass}
            value={receiveAccount}
            onChange={(e) => setReceiveAccount(e.target.value as ReceiveAccountKey)}
          >
            <option value="pix">{cashAccountLabel.pix}</option>
            <option value="wallet">{cashAccountLabel.wallet}</option>
          </select>
        </Field>
        <Field label="Valor recebido">
          <input
            type="number"
            step="0.01"
            min={0}
            className={inputClass}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={selected ? formatBRL(selected.open_total) : undefined}
          />
        </Field>
        <Field label="Data">
          <input
            type="date"
            className={inputClass}
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
          />
        </Field>
        <div className="flex items-end">
          <Button className="w-full" disabled={loading} onClick={submit}>
            {loading ? "Salvando…" : "Aplicar pagamento"}
          </Button>
        </div>
      </div>
      {selected ? (
        <p className="text-sm text-g-text-secondary">
          Saldo em aberto: <strong>{formatBRL(selected.open_total)}</strong>
          {" · "}
          Se o valor for maior que o saldo, a sobra vira crédito do cliente.
        </p>
      ) : null}
      {error ? <p className="text-sm text-g-red">{error}</p> : null}
    </div>
  );
}