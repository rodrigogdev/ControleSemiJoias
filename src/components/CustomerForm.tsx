"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { deleteCustomerAction, saveCustomerAction } from "@/app/actions";
import { Button, Field, inputClass } from "@/components/ui";
import type { Customer } from "@/lib/types";

export function CustomerForm({ customer }: { customer?: Customer }) {
  const [state, action, pending] = useActionState(saveCustomerAction, null);

  return (
    <form action={action} className="grid max-w-lg gap-3">
      {customer ? <input type="hidden" name="id" value={customer.id} /> : null}
      <Field label="Nome">
        <input
          name="name"
          required
          defaultValue={customer?.name}
          className={inputClass}
        />
      </Field>
      <Field label="Telefone">
        <input
          name="phone"
          required
          defaultValue={customer?.phone}
          className={inputClass}
        />
      </Field>
      <Button type="submit" disabled={pending}>
        Salvar
      </Button>
      {state?.error ? <p className="text-sm text-g-red">{state.error}</p> : null}
    </form>
  );
}

export function DeleteCustomerButton({ id }: { id: number }) {
  const router = useRouter();
  return (
    <Button
      variant="danger"
      type="button"
      onClick={async () => {
        if (!confirm("Excluir cliente?")) {
          return;
        }
        const res = await deleteCustomerAction(id);
        if (res.error) {
          alert(res.error);
          return;
        }
        router.push("/clientes");
        router.refresh();
      }}
    >
      Excluir
    </Button>
  );
}