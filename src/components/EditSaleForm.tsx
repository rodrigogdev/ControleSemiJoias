"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { updateSaleAction } from "@/app/actions";
import { Icon } from "@/components/Icon";
import { Button, Card, Field, inputClass, tableClass } from "@/components/ui";
import { modalityLabel } from "@/lib/labels";
import { buildReceivablePlan } from "@/lib/receivables";
import { formatBRL, roundMoney } from "@/lib/money";
import type { SaleDetail } from "@/lib/services/sales";
import type {
  CardSettlement,
  Customer,
  SaleModality,
  StockItem,
} from "@/lib/types";

type CartLine = {
  stockItemId: number;
  code: string;
  description: string;
  salePrice: number;
};

export function EditSaleForm({
  sale,
  customers,
  stockOptions,
  paymentLocked,
}: {
  sale: SaleDetail;
  customers: Customer[];
  stockOptions: StockItem[];
  paymentLocked: boolean;
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState(sale.customer_id);
  const [saleDate, setSaleDate] = useState(sale.sale_date);
  const [modality, setModality] = useState<SaleModality>(sale.modality);
  const [installmentCount, setInstallmentCount] = useState(sale.installment_count ?? 3);
  const [cardInstallments, setCardInstallments] = useState(sale.card_installments ?? 1);
  const [cardSettlement, setCardSettlement] = useState<CardSettlement>(
    sale.card_settlement ?? "monthly",
  );
  const [anticipationFee, setAnticipationFee] = useState(
    sale.anticipation_fee_percent ?? 5,
  );
  const [codeSearch, setCodeSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>(
    sale.lines
      .filter((l) => l.stock_item_id)
      .map((l) => ({
        stockItemId: l.stock_item_id!,
        code: l.item_code,
        description: l.description,
        salePrice: l.sale_price,
      })),
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const total = useMemo(
    () => roundMoney(cart.reduce((s, l) => s + l.salePrice, 0)),
    [cart],
  );

  const planPreview = useMemo(() => {
    if (paymentLocked || total <= 0) {
      return "";
    }
    try {
      const plan = buildReceivablePlan(total, saleDate, {
        modality,
        installmentCount: modality === "parcelado" ? installmentCount : undefined,
        cardInstallments: modality === "cartao" ? cardInstallments : undefined,
        cardSettlement: modality === "cartao" ? cardSettlement : undefined,
        anticipationFeePercent:
          modality === "cartao" && cardSettlement === "anticipated"
            ? anticipationFee
            : undefined,
      });
      if (modality === "combinado") {
        return "";
      }
      return plan.lines.map((l) => formatBRL(l.amount)).join(" · ");
    } catch {
      return "";
    }
  }, [
    paymentLocked,
    total,
    saleDate,
    modality,
    installmentCount,
    cardInstallments,
    cardSettlement,
    anticipationFee,
  ]);

  const stockMatch = useMemo(() => {
    const q = codeSearch.trim().toLowerCase();
    if (!q) {
      return [];
    }
    const inCart = new Set(cart.map((c) => c.stockItemId));
    return stockOptions
      .filter(
        (s) =>
          !inCart.has(s.id) &&
          (s.code.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q)),
      )
      .slice(0, 8);
  }, [stockOptions, codeSearch, cart]);

  async function submit() {
    if (cart.length === 0) {
      setError("A venda precisa de itens.");
      return;
    }
    setLoading(true);
    const res = await updateSaleAction({
      saleId: sale.id,
      customerId,
      saleDate,
      lines: cart.map((c) => ({
        stockItemId: c.stockItemId,
        salePrice: c.salePrice,
      })),
      payment: paymentLocked
        ? undefined
        : {
            modality,
            installmentCount: modality === "parcelado" ? installmentCount : undefined,
            cardInstallments: modality === "cartao" ? cardInstallments : undefined,
            cardSettlement: modality === "cartao" ? cardSettlement : undefined,
            anticipationFeePercent:
              modality === "cartao" && cardSettlement === "anticipated"
                ? anticipationFee
                : undefined,
          },
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    router.push(`/vendas/${sale.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Cliente">
            <select
              className={inputClass}
              value={customerId}
              onChange={(e) => setCustomerId(Number(e.target.value))}
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Data">
            <input
              type="date"
              className={inputClass}
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <Field label="Adicionar item">
          <input
            className={inputClass}
            value={codeSearch}
            onChange={(e) => setCodeSearch(e.target.value)}
          />
        </Field>
        {stockMatch.length > 0 ? (
          <ul className="mt-2 divide-y divide-g-border rounded-lg border border-g-border">
            {stockMatch.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex w-full justify-between px-3 py-2 text-sm hover:bg-g-blue-surface"
                  onClick={() => {
                    setCart((prev) => [
                      ...prev,
                      {
                        stockItemId: item.id,
                        code: item.code,
                        description: item.description,
                        salePrice: item.sale_price,
                      },
                    ]);
                    setCodeSearch("");
                  }}
                >
                  <span>
                    {item.code} · {item.description}
                  </span>
                  <span>{formatBRL(item.sale_price)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <table className={`mt-4 ${tableClass}`}>
          <tbody>
            {cart.map((line) => (
              <tr key={line.stockItemId} className="border-t border-g-border">
                <td className="py-2 pr-2">{line.code}</td>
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
                    onClick={() =>
                      setCart((prev) =>
                        prev.filter((l) => l.stockItemId !== line.stockItemId),
                      )
                    }
                  >
                    <Icon name="close" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 font-medium">Pagamento</h2>
        {paymentLocked ? (
          <p className="text-sm text-g-text-secondary">
            Pagamento bloqueado porque há parcelas já recebidas.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(["avista", "parcelado", "cartao", "combinado"] as SaleModality[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModality(m)}
                  className={`rounded-full px-4 py-2 text-sm ${
                    modality === m ? "bg-g-blue text-white" : "border border-g-border"
                  }`}
                >
                  {modalityLabel[m]}
                </button>
              ))}
            </div>
            {modality === "parcelado" ? (
              <Field label="Parcelas">
                <input
                  type="number"
                  min={2}
                  className={inputClass}
                  value={installmentCount}
                  onChange={(e) => setInstallmentCount(Number(e.target.value))}
                />
              </Field>
            ) : null}
            {modality === "cartao" ? (
              <>
                <Field label="Parcelas cartão (1-12)">
                  <input
                    type="number"
                    min={1}
                    max={12}
                    className={inputClass}
                    value={cardInstallments}
                    onChange={(e) => setCardInstallments(Number(e.target.value))}
                  />
                </Field>
                <Field label="Recebimento">
                  <select
                    className={inputClass}
                    value={cardSettlement}
                    onChange={(e) =>
                      setCardSettlement(e.target.value as CardSettlement)
                    }
                  >
                    <option value="monthly">Mês a mês</option>
                    <option value="anticipated">Antecipar</option>
                  </select>
                </Field>
              </>
            ) : null}
          </div>
        )}
        <p className="mt-4 text-2xl">{formatBRL(total)}</p>
        {!paymentLocked && planPreview ? (
          <p className="mt-2 text-xs text-g-text-secondary">Novo plano: {planPreview}</p>
        ) : null}
      </Card>

      {error ? <p className="text-sm text-g-red">{error}</p> : null}
      <Button disabled={loading} onClick={submit}>
        {loading ? "Salvando..." : "Salvar alterações"}
      </Button>
    </div>
  );
}