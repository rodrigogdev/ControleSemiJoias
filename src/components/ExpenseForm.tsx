"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { deleteExpenseAction, saveExpenseAction } from "@/app/actions";
import { CASH_ACCOUNT_KEYS, cashAccountLabel } from "@/lib/cash-accounts";
import { Button, Field, inputClass } from "@/components/ui";
import { todayISO } from "@/lib/dates";

export function ExpenseForm() {
  const [state, action, pending] = useActionState(saveExpenseAction, null);

  return (
    <form action={action} className="grid max-w-xl gap-3 md:grid-cols-2">
      <Field label="Descrição" className="md:col-span-2">
        <input name="description" required className={inputClass} />
      </Field>
      <Field label="Valor">
        <input name="amount" type="number" step="0.01" required className={inputClass} />
      </Field>
      <Field label="Data">
        <input
          name="expenseDate"
          type="date"
          required
          defaultValue={todayISO()}
          className={inputClass}
        />
      </Field>
      <Field label="Conta (saída do caixa)">
        <select name="cashAccount" className={inputClass} defaultValue="pix">
          {CASH_ACCOUNT_KEYS.map((k) => (
            <option key={k} value={k}>
              {cashAccountLabel[k]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Referência (opcional)">
        <select name="paymentMethod" className={inputClass} defaultValue="Pix">
          <option value="Pix">Pix</option>
          <option value="Dinheiro">Dinheiro</option>
          <option value="Cartão">Cartão</option>
        </select>
      </Field>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>
          Salvar despesa
        </Button>
        {state?.error ? <p className="mt-2 text-sm text-g-red">{state.error}</p> : null}
      </div>
    </form>
  );
}

export function ExpenseRowActions({ id }: { id: number }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-sm text-g-red"
      onClick={async () => {
        if (!confirm("Excluir despesa?")) {
          return;
        }
        await deleteExpenseAction(id);
        router.refresh();
      }}
    >
      Excluir
    </button>
  );
}