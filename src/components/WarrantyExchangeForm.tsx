"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { listCustomerSoldItemsAction, warrantyExchangeAction } from "@/app/actions";
import { DebouncedSearchField } from "@/components/DebouncedSearchField";
import { Button, Card, Field, inputClass, tableClass } from "@/components/ui";
import { cashAccountLabel, type ReceiveAccountKey } from "@/lib/cash-accounts";
import { todayISO } from "@/lib/dates";
import { formatBRL, roundMoney } from "@/lib/money";
import { filterCustomersForPicker } from "@/lib/customer-picker";
import type { Customer, StockItem } from "@/lib/types";

type SoldItem = StockItem & { sold_price: number; sale_id: number };

export function WarrantyExchangeForm({
  customers,
  availableStock,
  cardFeeRates,
}: {
  customers: Customer[];
  availableStock: StockItem[];
  cardFeeRates: { installments: number; fee_percent: number }[];
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState<number | "">("");
  const [exchangeDate, setExchangeDate] = useState(todayISO());
  const [returnedId, setReturnedId] = useState<number | "">("");
  const [newItemId, setNewItemId] = useState<number | "">("");
  const [newPrice, setNewPrice] = useState("");
  const [payMethod, setPayMethod] = useState<"pix" | "wallet" | "card">("pix");
  const [cardInstallments, setCardInstallments] = useState(1);
  const [newSearch, setNewSearch] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [soldItems, setSoldItems] = useState<SoldItem[]>([]);
  const [soldLoading, setSoldLoading] = useState(false);

  const onCustomerFilter = useCallback((q: string) => setCustomerFilter(q), []);

  const customerMatches = useMemo(
    () => filterCustomersForPicker(customers, customerFilter),
    [customers, customerFilter],
  );

  const returnedItem = soldItems.find((s) => s.id === returnedId);

  async function pickCustomer(id: number) {
    setCustomerId(id);
    setReturnedId("");
    setSoldLoading(true);
    const res = await listCustomerSoldItemsAction(id);
    setSoldLoading(false);
    setSoldItems(res.items ?? []);
  }
  const newItem = availableStock.find((s) => s.id === newItemId);

  const effectiveNewPrice = useMemo(() => {
    if (newPrice.trim() !== "") {
      const v = Number(String(newPrice).replace(",", "."));
      if (Number.isFinite(v)) {
        return roundMoney(v);
      }
    }
    return newItem ? roundMoney(newItem.sale_price) : 0;
  }, [newItem, newPrice]);

  const oldPrice = returnedItem ? roundMoney(returnedItem.sold_price) : 0;
  const diff = roundMoney(effectiveNewPrice - oldPrice);

  const newMatches = useMemo(() => {
    const q = newSearch.trim().toLowerCase();
    if (!q) {
      return [];
    }
    return availableStock
      .filter(
        (s) =>
          s.code.toLowerCase().includes(q) || s.description.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [availableStock, newSearch]);

  function cardNetPreview(gross: number, installments: number) {
    const n = Math.min(10, Math.max(1, installments));
    const row = cardFeeRates.find((r) => r.installments === n);
    const fee = row?.fee_percent ?? 3.86;
    return roundMoney(gross * (1 - fee / 100));
  }

  async function submit() {
    if (!customerId || !returnedId || !newItemId) {
      setError("Preencha cliente, item devolvido e item novo.");
      return;
    }
    if (diff > 0.01 && payMethod === "card" && cardInstallments < 1) {
      setError("Informe parcelas no cartão.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await warrantyExchangeAction({
      customerId: Number(customerId),
      exchangeDate,
      returnedStockItemId: Number(returnedId),
      newStockItemId: Number(newItemId),
      newSalePrice: newPrice.trim() ? effectiveNewPrice : undefined,
      payment:
        diff > 0.01
          ? payMethod === "card"
            ? { method: "card", cardInstallments }
            : { method: payMethod, receiveAccount: payMethod as ReceiveAccountKey }
          : undefined,
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setReturnedId("");
    setNewItemId("");
    setNewPrice("");
    setNewSearch("");
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Card className="p-5">
          <h2 className="mb-4 font-medium">Cliente</h2>
          <Field label="Buscar cliente">
            <DebouncedSearchField
              placeholder="Buscar por nome"
              onDebouncedChange={onCustomerFilter}
            />
          </Field>
          <ul className="mt-3 max-h-52 overflow-y-auto rounded-lg border border-g-border">
            {customerMatches.length === 0 ? (
              <li className="px-3 py-4 text-center text-sm text-g-text-secondary">
                {customerFilter
                  ? "Nenhum cliente encontrado."
                  : "Digite ao menos 3 caracteres para buscar."}
              </li>
            ) : (
              customerMatches.slice(0, 12).map((c) => (
                <li key={c.id} className="border-t border-g-border first:border-t-0">
                  <button
                    type="button"
                    className={`block w-full px-3 py-2.5 text-left text-sm hover:bg-[#f1f3f4] ${
                      customerId === c.id
                        ? "bg-g-blue-surface font-medium text-g-blue"
                        : ""
                    }`}
                    onClick={() => pickCustomer(c.id)}
                  >
                    {c.name}
                  </button>
                </li>
              ))
            )}
          </ul>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-g-border px-4 py-3 font-medium">
            Item devolvido (venda deste cliente)
          </div>
          {!customerId ? (
            <p className="p-6 text-sm text-g-text-secondary">Selecione um cliente.</p>
          ) : soldLoading ? (
            <p className="p-6 text-sm text-g-text-secondary">Carregando itens…</p>
          ) : soldItems.length === 0 ? (
            <p className="p-6 text-sm text-g-text-secondary">
              Nenhum item em posse deste cliente nas vendas ativas.
            </p>
          ) : (
            <table className={tableClass}>
              <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
                <tr>
                  <th className="px-4 py-2">Código</th>
                  <th className="px-4 py-2">Descrição</th>
                  <th className="px-4 py-2 text-right">Preço na venda</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {soldItems.map((s) => (
                  <tr key={s.id} className="border-t border-g-border">
                    <td className="px-4 py-2 font-medium">{s.code}</td>
                    <td className="px-4 py-2">{s.description}</td>
                    <td className="px-4 py-2 text-right">{formatBRL(s.sold_price)}</td>
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        className={`rounded-full px-3 py-1 text-sm ${
                          returnedId === s.id
                            ? "bg-g-blue text-white"
                            : "border border-g-border"
                        }`}
                        onClick={() => setReturnedId(s.id)}
                      >
                        Devolver
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-medium">Item novo</h2>
          <Field label="Buscar no estoque">
            <input
              className={inputClass}
              value={newSearch}
              onChange={(e) => setNewSearch(e.target.value)}
              placeholder="Código ou descrição"
            />
          </Field>
          {newMatches.length > 0 ? (
            <ul className="mt-2 divide-y divide-g-border rounded-lg border border-g-border">
              {newMatches.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-[#f1f3f4]"
                    onClick={() => {
                      setNewItemId(item.id);
                      setNewPrice("");
                      setNewSearch(item.code);
                    }}
                  >
                    <span>
                      <strong>{item.code}</strong> · {item.description}
                    </span>
                    <span>{formatBRL(item.sale_price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {newItem ? (
            <p className="mt-3 text-sm text-g-text-secondary">
              Selecionado: <strong>{newItem.code}</strong> ·{" "}
              {formatBRL(newItem.sale_price)}
            </p>
          ) : null}
          <Field label="Preço na troca (opcional)" className="mt-4">
            <input
              type="number"
              step="0.01"
              className={inputClass}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder={newItem ? String(newItem.sale_price) : undefined}
            />
          </Field>
        </Card>
      </div>

      <Card className="h-fit p-5">
        <Field label="Data da troca">
          <input
            type="date"
            className={inputClass}
            value={exchangeDate}
            onChange={(e) => setExchangeDate(e.target.value)}
          />
        </Field>

        <div className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-g-text-secondary">Item devolvido</span>
            <span>{returnedItem ? formatBRL(oldPrice) : "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-g-text-secondary">Item novo</span>
            <span>{newItem ? formatBRL(effectiveNewPrice) : "—"}</span>
          </div>
          <div className="flex justify-between border-t border-g-border pt-2 font-medium">
            <span>Diferença</span>
            <span>{returnedItem && newItem ? formatBRL(diff) : "—"}</span>
          </div>
        </div>

        {diff > 0.01 ? (
          <div className="mt-4 space-y-3 border-t border-g-border pt-4">
            <p className="text-sm font-medium">Cliente paga a diferença</p>
            <Field label="Forma">
              <select
                className={inputClass}
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as "pix" | "wallet" | "card")}
              >
                <option value="pix">{cashAccountLabel.pix}</option>
                <option value="wallet">{cashAccountLabel.wallet}</option>
                <option value="card">{cashAccountLabel.card}</option>
              </select>
            </Field>
            {payMethod === "card" ? (
              <>
                <Field label="Parcelas (1–10)">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    className={inputClass}
                    value={cardInstallments}
                    onChange={(e) => setCardInstallments(Number(e.target.value))}
                  />
                </Field>
                <p className="text-xs text-g-text-secondary">
                  Líquido no cartão: {formatBRL(cardNetPreview(diff, cardInstallments))}
                </p>
              </>
            ) : null}
          </div>
        ) : null}

        {diff < -0.01 ? (
          <p className="mt-4 rounded-lg bg-g-blue-surface px-3 py-2 text-sm text-g-blue">
            A diferença de {formatBRL(Math.abs(diff))} vira crédito para o cliente.
          </p>
        ) : null}

        {error ? <p className="mt-4 text-sm text-g-red">{error}</p> : null}

        <Button className="mt-4 w-full" disabled={loading} onClick={submit}>
          {loading ? "Salvando…" : "Confirmar troca"}
        </Button>
      </Card>
    </div>
  );
}