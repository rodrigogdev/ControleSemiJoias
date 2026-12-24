import { getDb } from "@/lib/db";

function codeExists(code: string): boolean {
  const row = getDb()
    .prepare(`SELECT 1 FROM stock_items WHERE code = ?`)
    .get(code);
  return !!row;
}

export function getMaxNumericStockCode(): number {
  const db = getDb();
  const rows = db
    .prepare(`SELECT code FROM stock_items WHERE instr(code, '-') = 0`)
    .all() as { code: string }[];
  let max = 0;
  for (const { code } of rows) {
    if (/^\d+$/.test(code)) {
      const n = Number(code);
      if (n > max) {
        max = n;
      }
    }
  }
  return max;
}

export function peekNextStockCode(): string {
  let next = getMaxNumericStockCode() + 1;
  while (codeExists(String(next))) {
    next += 1;
  }
  return String(next);
}

export function allocateStockCodes(count: number): string[] {
  if (count < 1) {
    return [];
  }
  const codes: string[] = [];
  let cursor = getMaxNumericStockCode();
  for (let i = 0; i < count; i += 1) {
    cursor += 1;
    while (codeExists(String(cursor))) {
      cursor += 1;
    }
    codes.push(String(cursor));
  }
  return codes;
}