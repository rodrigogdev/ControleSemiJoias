"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { DebouncedSearchField } from "@/components/DebouncedSearchField";
import { createSaleAction, saveCustomerAction } from "@/app/actions";
import { Icon } from "@/components/Icon";
import { Button, Card, Field, inputClass, tableClass } from "@/components/ui";
import { todayISO } from "@/lib/dates";
import { buildReceivablePlan } from "@/lib/receivables";
import { modalityLabel } from "@/lib/labels";
import { formatBRL, roundMoney } from "@/lib/money";
import { cashAccountLabel, type ReceiveAccountKey } from "@/lib/cash-accounts";
import { filterCustomersForPicker } from "@/lib/customer-picker";
import type { Customer, SaleModality, StockItem } from "@/lib/types";

type CartLine = {
  stockItemId: number;
  code: string;
  description: string;
  cost: number;
  salePrice: number;
};

function cardNetPreview(
  gross: number,
  installments: number,
  rates: { installments: number; fee_percent: number }[],
) {
  const n = Math.min(10, Math.max(1, installments));
  const row = rates.find((r) => r.installments === n);
  const fee = row?.fee_percent ?? 3.86;
  return roundMoney(gross * (1 - fee / 100));
}

export function VenderForm({
  customers,
  availableStock,
  cardFeeRates,
  customerCreditBalances,
}: {
  customers: Customer[];
  availableStock: StockItem[];
  cardFeeRates: { installments: number; fee_percent: number }[];
  customerCreditBalances: Record<number, number>;
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState<number | "">("");
  const [saleDate, setSaleDate] = useState(todayISO());
  const [modality, setModality] = useState<SaleModality>("avista");
  const [installmentCount, setInstallmentCount] = useState(3);
  const [cardInstallments, setCardInstallments] = useState(1);
  const [receiveAccount, setReceiveAccount] = useState<ReceiveAccountKey>("pix");
  const [codeSearch, setCodeSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [newClientOpen, setNewClientOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [creditToApply, setCreditToApply] = useState("");
  const onCustomerFilter = useCallback((q: string) => setCustomerFilter(q), []);

  const availableCredit =
    customerId && customerCreditBalances[Number(customerId)]
      ? customerCreditBalances[Number(customerId)]
      : 0;

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId),
    [customers, customerId],
  );

  const customerMatches = useMemo(
    () => filterCustomersForPicker(customers, customerFilter),
    [customers, customerFilter],
  );

  const total = useMemo(
    () => roundMoney(cart.reduce((s, l) => s + l.salePrice, 0)),
    [cart],
  );

  const creditApplied = useMemo(() => {
    if (!creditToApply.trim() || modality === "cartao") {
      return 0;
    }
    const v = Number(String(creditToApply).replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) {
      return 0;
    }
    return roundMoney(Math.min(v, total, availableCredit));
  }, [creditToApply, total, availableCredit, modality]);

  const amountDue = useMemo(
    () => roundMoney(total - creditApplied),
    [total, creditApplied],
  );

  const previewAmounts = useMemo(() => {
    if (amountDue <= 0 && creditApplied > 0) {
      return [];
    }
    if (amountDue <= 0) {
      return [];
    }
    try {
      const plan = buildReceivablePlan(amountDue, saleDate, {
        modality,
        installmentCount: modality === "parcelado" ? installmentCount : undefined,
        cardInstallments: modality === "cartao" ? cardInstallments : undefined,
        cardSettlement: modality === "cartao" ? "monthly" : undefined,
      });
      return plan.lines.map((l) => l.amount);
    } catch {
      return [];
    }
  }, [
    amountDue,
    creditApplied,
    saleDate,
    modality,
    installmentCount,
    cardInstallments,
  ]);

  const cardNet = useMemo(() => {
    if (modality !== "cartao" || amountDue <= 0) {
      return null;
    }
    return cardNetPreview(amountDue, cardInstallments, cardFeeRates);
  }, [modality, amountDue, cardInstallments, cardFeeRates]);

  const stockMatch = useMemo(() => {
    const q = codeSearch.trim().toLowerCase();
    if (!q) {
      return [];
    }
    return availableStock
      .filter(
        (s) =>
          s.code.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [availableStock, codeSearch]);

  function addItem(item: StockItem) {
    if (cart.some((c) => c.stockItemId === item.id)) {
      setError("Item já está no carrinho.");
      return;
    }
    setCart((prev) => [
      ...prev,
      {
        stockItemId: item.id,
        code: item.code,
        description: item.description,
        cost: item.purchase_price,
        salePrice: item.sale_price,
      },
    ]);
    setCodeSearch("");
    setError(null);
  }

  async function handleNewClient() {
    const fd = new FormData();
    fd.set("name", newName);
    fd.set("phone", newPhone);
    const res = await saveCustomerAction(null, fd);
    if (res.error) {
      setError(res.error);
      return;
    }
    setNewClientOpen(false);
    setNewName("");
    setNewPhone("");
    router.refresh();
  }

  async function submitSale() {
    if (!customerId) {
      setError("Selecione um cliente.");
      return;
    }
    if (cart.length === 0) {
      setError("Adicione itens à venda.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await createSaleAction({
      customerId: Number(customerId),
      saleDate,
      lines: cart.map((c) => ({
        stockItemId: c.stockItemId,
        salePrice: c.salePrice,
      })),
      payment: {
        modality,
        installmentCount: modality === "parcelado" ? installmentCount : undefined,
        cardInstallments: modality === "cartao" ? cardInstallments : undefined,
        cardSettlement: modality === "cartao" ? "monthly" : undefined,
        receiveAccount:
          modality === "avista" ||
          modality === "combinado" ||
          modality === "parcelado"
            ? receiveAccount
            : undefined,
      },
      creditToApply: creditApplied > 0 ? creditApplied : undefined,
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setCart([]);
    setCodeSearch("");
    setCreditToApply("");
    router.refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Card className="p-5">
          <h2 className="mb-4 text-base font-medium">Cliente e data</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Field label="Cliente">
                <DebouncedSearchField
                  placeholder="Buscar por nome"
                  onDebouncedChange={onCustomerFilter}
                />
              </Field>
              {selectedCustomer ? (
                <p className="mt-2 text-sm text-g-text-secondary">
                  Selecionado:{" "}
                  <span className="font-medium text-g-text">
                    {selectedCustomer.name}
                  </span>{" "}
                  <button
                    type="button"
                    className="ml-2 text-g-blue hover:underline"
                    onClick={() => setCustomerId("")}
                  >
                    Trocar
                  </button>
                </p>
              ) : null}
              <ul className="mt-3 max-h-52 overflow-y-auto rounded-lg border border-g-border">
                {customerMatches.length === 0 ? (
                  <li className="px-3 py-4 text-center text-sm text-g-text-secondary">
                    {customerFilter
                      ? "Nenhum cliente encontrado."
                      : "Digite ao menos 3 caracteres para buscar."}
                  </li>
                ) : (
                  customerMatches.map((c) => (
                    <li key={c.id} className="border-t border-g-border first:border-t-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerId(c.id);
                          setError(null);
                        }}
                        className={`w-full px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#f8f9fa] ${
                          customerId === c.id
                            ? "bg-g-blue-surface font-medium text-g-blue"
                            : ""
                        }`}
                      >
                        {c.name}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
            <Field label="Data da venda" className="md:col-span-2 md:max-w-xs">
              <input
                type="date"
                className={inputClass}
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
              />
            </Field>
          </div>
          <button
            type="button"
            className="mt-3 text-sm text-g-blue hover:underline"
            onClick={() => setNewClientOpen((v) => !v)}
          >
            + Novo cliente
          </button>
          {newClientOpen ? (
            <div className="mt-4 grid gap-3 rounded-lg border border-g-border bg-[#f8f9fa] p-4 md:grid-cols-3">
              <Field label="Nome">
                <input className={inputClass} value={newName} onChange={(e) => setNewName(e.target.value)} />
              </Field>
              <Field label="Telefone">
                <input className={inputClass} value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
              </Field>
              <div className="flex items-end">
                <Button type="button" onClick={handleNewClient}>
                  Salvar cliente
                </Button>
              </div>
            </div>
          ) : null}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-base font-medium">Itens</h2>
          <Field label="Buscar por código ou descrição">
            <input
              className={inputClass}
              value={codeSearch}
              onChange={(e) => setCodeSearch(e.target.value)}
              placeholder="Ex: 6006, brinco..."
            />
          </Field>
          {stockMatch.length > 0 ? (
            <ul className="mt-2 divide-y divide-g-border rounded-lg border border-g-border">
              {stockMatch.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-g-blue-surface"
                    onClick={() => addItem(item)}
                  >
                    <span>
                      <strong>{item.code}</strong> · {item.description}
                    </span>
                    <span className="text-g-text-secondary">{formatBRL(item.sale_price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-4 overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr className="border-b border-g-border text-left text-g-text-secondary">
                  <th className="py-2 pr-2">Código</th>
                  <th className="py-2 pr-2">Descrição</th>
                  <th className="py-2 pr-2">Valor</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {cart.map((line) => (
                  <tr key={line.stockItemId} className="border-b border-g-border">
                    <td className="py-2 pr-2 font-medium">{line.code}</td>
                    <td className="py-2 pr-2">{line.description}</td>
                    <td className="py-2 pr-2">
                      <input
                        type="number"
                        step="0.01"
                        className={`${inputClass} max-w-[120px]`}
                        value={line.salePrice}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setCart((prev) =>
                            prev.map((l) =>
                              l.stockItemId === line.stockItemId
                                ? { ...l, salePrice: v }
                                : l,
                            ),
                          );
                        }}
                      />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        className="text-g-text-secondary hover:text-g-red"
                        onClick={() =>
                          setCart((prev) =>
                            prev.filter((l) => l.stockItemId !== line.stockItemId),
                          )
                        }
                      >
                        <Icon name="close" className="text-[18px]" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {cart.length === 0 ? (
              <p className="py-6 text-center text-sm text-g-text-secondary">
                Nenhum item adicionado.
              </p>
            ) : null}
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <Card className="sticky top-6 p-5">
          <h2 className="mb-4 text-base font-medium">Pagamento</h2>
          <div className="flex flex-wrap gap-2">
            {(["avista", "parcelado", "cartao", "combinado"] as SaleModality[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModality(m)}
                className={`rounded-full px-4 py-2 text-sm ${
                  modality === m
                    ? "bg-g-blue text-white"
                    : "border border-g-border bg-g-surface text-g-text-secondary"
                }`}
              >
                {modalityLabel[m]}
              </button>
            ))}
          </div>

          {availableCredit > 0 && modality !== "cartao" ? (
            <Field label={`Usar crédito (disponível ${formatBRL(availableCredit)})`} className="mt-4">
              <input
                type="number"
                step="0.01"
                min={0}
                max={Math.min(availableCredit, total)}
                className={inputClass}
                value={creditToApply}
                onChange={(e) => setCreditToApply(e.target.value)}
                placeholder="0,00"
              />
            </Field>
          ) : null}

          {modality === "avista" || modality === "combinado" ? (
            <Field label="Entra em qual conta?" className="mt-4">
              <select
                className={inputClass}
                value={receiveAccount}
                onChange={(e) => setReceiveAccount(e.target.value as ReceiveAccountKey)}
              >
                <option value="pix">{cashAccountLabel.pix}</option>
                <option value="wallet">{cashAccountLabel.wallet}</option>
              </select>
            </Field>
          ) : null}

          {modality === "parcelado" ? (
            <>
              <Field label="Número de parcelas" className="mt-4">
                <input
                  type="number"
                  min={2}
                  max={48}
                  className={inputClass}
                  value={installmentCount}
                  onChange={(e) => setInstallmentCount(Number(e.target.value))}
                />
              </Field>
              <Field label="Conta padrão ao receber" className="mt-4">
                <select
                  className={inputClass}
                  value={receiveAccount}
                  onChange={(e) => setReceiveAccount(e.target.value as ReceiveAccountKey)}
                >
                  <option value="pix">{cashAccountLabel.pix}</option>
                  <option value="wallet">{cashAccountLabel.wallet}</option>
                </select>
              </Field>
            </>
          ) : null}

          {modality === "cartao" ? (
            <div className="mt-4 space-y-3">
              <Field label="Parcelas no cartão (1–10)">
                <input
                  type="number"
                  min={1}
                  max={10}
                  className={inputClass}
                  value={cardInstallments}
                  onChange={(e) => setCardInstallments(Number(e.target.value))}
                />
              </Field>
              {cardNet != null ? (
                <p className="text-sm text-g-text-secondary">
                  Crédito na conta cartão (após taxa):{" "}
                  <strong className="text-g-text">{formatBRL(cardNet)}</strong>
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6 border-t border-g-border pt-4">
            <p className="text-sm text-g-text-secondary">Total da venda</p>
            <p className="text-3xl font-normal">{formatBRL(total)}</p>
            {creditApplied > 0 ? (
              <p className="mt-1 text-sm text-g-text-secondary">
                Crédito · −{formatBRL(creditApplied)} · a receber/pagar{" "}
                <strong className="text-g-text">{formatBRL(amountDue)}</strong>
              </p>
            ) : null}
            {previewAmounts.length > 0 && modality !== "combinado" ? (
              <div className="mt-3 space-y-1">
                <p className="text-xs font-medium text-g-text-secondary">Recebíveis</p>
                {previewAmounts.map((a, i) => (
                  <p key={i} className="text-sm">
                    {i + 1}/{previewAmounts.length} · {formatBRL(a)}
                  </p>
                ))}
              </div>
            ) : null}
          </div>

          {error ? <p className="mt-3 text-sm text-g-red">{error}</p> : null}

          <Button
            className="mt-4 w-full"
            disabled={loading}
            onClick={submitSale}
          >
            {loading ? "Salvando..." : "Confirmar venda"}
          </Button>
        </Card>
      </div>
    </div>
  );
}