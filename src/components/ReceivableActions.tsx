"use client";

import { useRouter } from "next/navigation";
import { markOpenAction, markPaidAction } from "@/app/actions";
import { Button } from "@/components/ui";

export function ReceivableActions({
  id,
  status,
}: {
  id: number;
  status: string;
}) {
  const router = useRouter();

  async function markPaid() {
    await markPaidAction(id);
    router.refresh();
  }

  async function markOpen() {
    await markOpenAction(id);
    router.refresh();
  }

  if (status === "open") {
    return (
      <Button variant="secondary" className="!px-3 !py-1 text-xs" onClick={markPaid}>
        Marcar recebido
      </Button>
    );
  }

  return (
    <Button variant="text" className="!px-2 !py-1 text-xs" onClick={markOpen}>
      Reabrir
    </Button>
  );
}