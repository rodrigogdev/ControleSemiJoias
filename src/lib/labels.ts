import type { CardSettlement, SaleModality } from "@/lib/types";

export const modalityLabel: Record<SaleModality, string> = {
  avista: "À vista",
  parcelado: "Parcelado",
  cartao: "Cartão",
  combinado: "Combinado",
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