"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createTransferAction } from "@/app/actions";
import {
  CASH_ACCOUNT_KEYS,
  cashAccountLabel,
  type CashAccountKey,
} from "@/lib/cash-accounts";
import { todayISO } from "@/lib/dates";
import { Button, Field, inputClass } from "@/components/ui";

export function AccountTransferForm() {
  const router = useRouter();
  const [from, setFrom] = useState<CashAccountKey>("pix");
  const [to, setTo] = useState<CashAccountKey>("wallet");
  const [amount, setAmount] = useState("");
  const [transferDate, setTransferDate] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(String(amount).replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) {
      setError("Informe um valor válido.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await createTransferAction({
      from,
      to,
      amount: value,
      transferDate,
      description: description.trim() || undefined,
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setAmount("");
    setDescription("");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid max-w-xl gap-3 md:grid-cols-2">
      <Field label="De">
        <select
          className={inputClass}
          value={from}
          onChange={(e) => setFrom(e.target.value as CashAccountKey)}
        >
          {CASH_ACCOUNT_KEYS.map((k) => (
            <option key={k} value={k}>
              {cashAccountLabel[k]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Para">
        <select
          className={inputClass}
          value={to}
          onChange={(e) => setTo(e.target.value as CashAccountKey)}
        >
          {CASH_ACCOUNT_KEYS.map((k) => (
            <option key={k} value={k}>
              {cashAccountLabel[k]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Valor">
        <input
          type="number"
          step="0.01"
          required
          className={inputClass}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>
      <Field label="Data">
        <input
          type="date"
          required
          className={inputClass}
          value={transferDate}
          onChange={(e) => setTransferDate(e.target.value)}
        />
      </Field>
      <Field label="Observação" className="md:col-span-2">
        <input
          className={inputClass}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <div className="md:col-span-2">
        <Button type="submit" disabled={loading}>
          Transferir
        </Button>
        {error ? <p className="mt-2 text-sm text-g-red">{error}</p> : null}
      </div>
    </form>
  );
}