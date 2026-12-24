import { monthlyDueDates } from "@/lib/dates";
import { roundMoney, splitAmount } from "@/lib/money";
import type { PaymentInput, ReceivableLine } from "@/lib/types";

export type ReceivableDraft = Pick<
  ReceivableLine,
  "sequence" | "amount" | "due_date"
>;

export function buildReceivablePlan(
  grossTotal: number,
  saleDate: string,
  payment: PaymentInput,
): { netTotal: number; installmentCount: number | null; lines: ReceivableDraft[] } {
  const gross = roundMoney(grossTotal);

  if (payment.modality === "avista") {
    return {
      netTotal: gross,
      installmentCount: 1,
      lines: [{ sequence: 1, amount: gross, due_date: saleDate }],
    };
  }

  if (payment.modality === "combinado") {
    return {
      netTotal: gross,
      installmentCount: 1,
      lines: [{ sequence: 1, amount: gross, due_date: saleDate }],
    };
  }

  if (payment.modality === "parcelado") {
    const n = payment.installmentCount ?? 1;
    const amounts = splitAmount(gross, n);
    const dates = monthlyDueDates(saleDate, n);
    return {
      netTotal: gross,
      installmentCount: n,
      lines: amounts.map((amount, i) => ({
        sequence: i + 1,
        amount,
        due_date: dates[i],
      })),
    };
  }

  const n = payment.cardInstallments ?? 1;
  const settlement = payment.cardSettlement ?? "monthly";

  if (settlement === "anticipated") {
    const fee = payment.anticipationFeePercent ?? 0;
    const net = roundMoney(gross * (1 - fee / 100));
    return {
      netTotal: net,
      installmentCount: 1,
      lines: [{ sequence: 1, amount: net, due_date: saleDate }],
    };
  }

  const amounts = splitAmount(gross, n);
  const dates = monthlyDueDates(saleDate, n);
  return {
    netTotal: gross,
    installmentCount: n,
    lines: amounts.map((amount, i) => ({
      sequence: i + 1,
      amount,
      due_date: dates[i],
    })),
  };
}