import { DEFAULT_CARD_FEE_PERCENT } from "@/lib/cash-accounts";
import { getDb } from "@/lib/db";
import { roundMoney } from "@/lib/money";

export function getCardFeePercent(installments: number): number {
  const n = Math.min(10, Math.max(1, Math.round(installments)));
  const row = getDb()
    .prepare(`SELECT fee_percent FROM card_fee_rates WHERE installments = ?`)
    .get(n) as { fee_percent: number } | undefined;
  if (row) {
    return row.fee_percent;
  }
  return DEFAULT_CARD_FEE_PERCENT[n] ?? DEFAULT_CARD_FEE_PERCENT[1];
}

export function cardNetFromGross(gross: number, installments: number): number {
  const fee = getCardFeePercent(installments);
  return roundMoney(gross * (1 - fee / 100));
}

export function listCardFeeRates(): { installments: number; fee_percent: number }[] {
  const rows = getDb()
    .prepare(`SELECT installments, fee_percent FROM card_fee_rates ORDER BY installments`)
    .all() as { installments: number; fee_percent: number }[];
  if (rows.length === 0) {
    return Object.entries(DEFAULT_CARD_FEE_PERCENT).map(([k, fee_percent]) => ({
      installments: Number(k),
      fee_percent,
    }));
  }
  return rows;
}

export function saveCardFeeRates(
  rates: { installments: number; fee_percent: number }[],
): void {
  const db = getDb();
  const upsert = db.prepare(
    `INSERT INTO card_fee_rates (installments, fee_percent) VALUES (?, ?)
     ON CONFLICT(installments) DO UPDATE SET fee_percent = excluded.fee_percent`,
  );
  const tx = db.transaction(() => {
    for (const r of rates) {
      if (r.installments >= 1 && r.installments <= 10) {
        upsert.run(r.installments, r.fee_percent);
      }
    }
  });
  tx();
}