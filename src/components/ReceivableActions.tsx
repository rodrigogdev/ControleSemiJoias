"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { markOpenAction, markPaidAction } from "@/app/actions";
import { cashAccountLabel, type ReceiveAccountKey } from "@/lib/cash-accounts";
import { Button } from "@/components/ui";
import type { SaleModality } from "@/lib/types";

export function ReceivableActions({
  id,
  status,
  saleModality,
  defaultReceiveAccount,
}: {
  id: number;
  status: string;
  saleModality: SaleModality;
  defaultReceiveAccount?: ReceiveAccountKey | null;
}) {
  const router = useRouter();
  const [account, setAccount] = useState<ReceiveAccountKey>(
    defaultReceiveAccount ?? "pix",
  );

  async function markPaid() {
    const res = await markPaidAction(
      id,
      undefined,
      saleModality === "cartao" ? undefined : account,
    );
    if (res.error) {
      alert(res.error);
      return;
    }
    router.refresh();
  }

  async function markOpen() {
    await markOpenAction(id);
    router.refresh();
  }

  if (status === "open") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {saleModality !== "cartao" ? (
          <select
            className="rounded-lg border border-g-border bg-g-surface px-2 py-1 text-xs"
            value={account}
            onChange={(e) => setAccount(e.target.value as ReceiveAccountKey)}
          >
            <option value="pix">{cashAccountLabel.pix}</option>
            <option value="wallet">{cashAccountLabel.wallet}</option>
          </select>
        ) : null}
        <Button variant="secondary" className="!px-3 !py-1 text-xs" onClick={markPaid}>
          Marcar recebido
        </Button>
      </div>
    );
  }

  return (
    <Button variant="text" className="!px-2 !py-1 text-xs" onClick={markOpen}>
      Reabrir
    </Button>
  );
}