import type { CardSettlement, SaleModality } from "@/lib/types";

export const modalityLabel: Record<SaleModality, string> = {
  avista: "À vista",
  parcelado: "Parcelado",
  cartao: "Cartão",
  combinado: "Combinado",
};

export const cashMovementKindLabel: Record<string, string> = {
  opening_balance: "Saldo inicial",
  sale_card: "Venda cartão",
  receivable: "Recebimento",
  expense: "Despesa",
  purchase: "Compra estoque",
  transfer_in: "Transferência (entrada)",
  transfer_out: "Transferência (saída)",
  warranty_payment: "Troca garantia",
};

const cashMovementInflowKinds = new Set([
  "opening_balance",
  "sale_card",
  "receivable",
  "transfer_in",
  "warranty_payment",
]);

const cashMovementOutflowKinds = new Set(["expense", "purchase", "transfer_out"]);

export function cashMovementValueClass(kind: string, amount = 0) {
  if (cashMovementInflowKinds.has(kind)) {
    return "font-medium text-g-green";
  }
  if (cashMovementOutflowKinds.has(kind)) {
    return "font-medium text-g-red";
  }
  return amount >= 0 ? "font-medium text-g-green" : "font-medium text-g-red";
}

export const customerCreditKindLabel: Record<string, string> = {
  exchange: "Troca garantia",
  overpayment: "Sobra de pagamento",
  sale_use: "Uso em venda",
};

export function cardSettlementLabel(s: CardSettlement | null) {
  if (s === "anticipated") {
    return "Antecipar (com taxa)";
  }
  if (s === "monthly") {
    return "Disponível mês a mês";
  }
  return "—";
}