export const CASH_ACCOUNT_KEYS = ["card", "pix", "wallet"] as const;
export type CashAccountKey = (typeof CASH_ACCOUNT_KEYS)[number];
export type ReceiveAccountKey = Extract<CashAccountKey, "pix" | "wallet">;

export const cashAccountLabel: Record<CashAccountKey, string> = {
  card: "Conta cartão",
  pix: "Conta PIX",
  wallet: "Caixa (dinheiro)",
};

export function isCashAccountKey(v: string): v is CashAccountKey {
  return (CASH_ACCOUNT_KEYS as readonly string[]).includes(v);
}

export const DEFAULT_CARD_FEE_PERCENT: Record<number, number> = {
  1: 3.86,
  2: 9.86,
  3: 11.24,
  4: 12.59,
  5: 13.92,
  6: 15.22,
  7: 16.5,
  8: 17.76,
  9: 18.99,
  10: 20.19,
};