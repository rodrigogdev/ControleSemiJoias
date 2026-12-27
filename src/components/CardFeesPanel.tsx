"use client";

import { useState } from "react";
import { saveCardFeesAction } from "@/app/actions";
import { Button, Field, inputClass } from "@/components/ui";

export function CardFeesPanel({
  rates,
}: {
  rates: { installments: number; fee_percent: number }[];
}) {
  const [rows, setRows] = useState(rates);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function save() {
    setLoading(true);
    setMessage(null);
    const res = await saveCardFeesAction(rows);
    setLoading(false);
    if (res.error) {
      setMessage(res.error);
      return;
    }
    setMessage("Taxas salvas.");
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-g-text-secondary">
        Percentual descontado sobre o total da venda no cartão (1x a 10x). O líquido
        entra na conta cartão na hora da venda.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {rows.map((row, i) => (
          <Field key={row.installments} label={`${row.installments}x (%)`}>
            <input
              type="number"
              step="0.01"
              className={inputClass}
              value={row.fee_percent}
              onChange={(e) => {
                const next = [...rows];
                next[i] = {
                  ...row,
                  fee_percent: Number(e.target.value),
                };
                setRows(next);
              }}
            />
          </Field>
        ))}
      </div>
      <Button type="button" disabled={loading} onClick={save}>
        Salvar taxas do cartão
      </Button>
      {message ? (
        <p
          className={`text-sm ${message.includes("salvas") ? "text-g-text-secondary" : "text-g-red"}`}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}