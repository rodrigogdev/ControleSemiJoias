"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelSaleAction } from "@/app/actions";
import { Button, LinkButton } from "@/components/ui";

export function SaleActions({
  saleId,
  canCancel,
  canEdit,
}: {
  saleId: number;
  canCancel: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onCancel() {
    if (!confirm("Cancelar esta venda e devolver itens ao estoque?")) {
      return;
    }
    setLoading(true);
    const res = await cancelSaleAction(saleId);
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canEdit ? (
        <LinkButton href={`/vendas/${saleId}/editar`} variant="secondary">
          Editar
        </LinkButton>
      ) : null}
      {canCancel ? (
        <Button variant="danger" disabled={loading} onClick={onCancel}>
          Cancelar venda
        </Button>
      ) : null}
      {error ? <p className="text-sm text-g-red">{error}</p> : null}
    </div>
  );
}