import type { CashAccountKey } from "@/lib/cash-accounts";
import { getDb } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { roundMoney } from "@/lib/money";
import { cardNetFromGross } from "@/lib/services/card-fees";

export type CashMovementRow = {
  id: number;
  account: CashAccountKey;
  amount: number;
  movement_date: string;
  kind: string;
  description: string | null;
  sale_id: number | null;
  receivable_id: number | null;
  expense_id: number | null;
  transfer_id: number | null;
  created_at: string;
};

const OPENING_META_KEY = "opening_balances_20261227";

export function applyTargetBalances(
  targets: Record<CashAccountKey, number>,
  movementDate: string,
): void {
  const current = getAccountBalances();
  const db = getDb();
  const tx = db.transaction(() => {
    for (const account of ["card", "pix", "wallet"] as CashAccountKey[]) {
      const delta = roundMoney(targets[account] - current[account]);
      if (Math.abs(delta) < 0.005) {
        continue;
      }
      insertMovement({
        account,
        amount: delta,
        movementDate,
        kind: "opening_balance",
        description: "Saldo inicial",
      });
    }
    db.prepare(
      `INSERT INTO app_meta (key, value) VALUES (?, '1')
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run(OPENING_META_KEY);
  });
  tx();
}

export function openingBalancesApplied(): boolean {
  const row = getDb()
    .prepare(`SELECT value FROM app_meta WHERE key = ?`)
    .get(OPENING_META_KEY) as { value: string } | undefined;
  return row?.value === "1";
}

export function getAccountBalances(): Record<CashAccountKey, number> {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT account, COALESCE(SUM(amount), 0) as balance
       FROM cash_movements GROUP BY account`,
    )
    .all() as { account: CashAccountKey; balance: number }[];
  const out: Record<CashAccountKey, number> = { card: 0, pix: 0, wallet: 0 };
  for (const r of rows) {
    out[r.account] = roundMoney(r.balance);
  }
  return out;
}

function insertMovement(input: {
  account: CashAccountKey;
  amount: number;
  movementDate: string;
  kind: string;
  description?: string;
  saleId?: number;
  receivableId?: number;
  expenseId?: number;
  transferId?: number;
  stockItemId?: number;
}) {
  getDb()
    .prepare(
      `INSERT INTO cash_movements (
        account, amount, movement_date, kind, description,
        sale_id, receivable_id, expense_id, transfer_id, stock_item_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.account,
      roundMoney(input.amount),
      input.movementDate,
      input.kind,
      input.description ?? null,
      input.saleId ?? null,
      input.receivableId ?? null,
      input.expenseId ?? null,
      input.transferId ?? null,
      input.stockItemId ?? null,
    );
}

export function debitStockPurchase(input: {
  account: CashAccountKey;
  amount: number;
  movementDate: string;
  stockItemId?: number;
  description: string;
}) {
  insertMovement({
    account: input.account,
    amount: -Math.abs(input.amount),
    movementDate: input.movementDate,
    kind: "purchase",
    description: input.description,
    stockItemId: input.stockItemId,
  });
}

export function creditCardSale(saleId: number, gross: number, installments: number, saleDate: string) {
  const net = cardNetFromGross(gross, installments);
  const fee = roundMoney(gross - net);
  insertMovement({
    account: "card",
    amount: net,
    movementDate: saleDate,
    kind: "sale_card",
    description: `Venda #${saleId} cartão (taxa ${fee.toFixed(2)})`,
    saleId,
  });
}

export function creditReceiveAccount(input: {
  account: CashAccountKey;
  amount: number;
  movementDate: string;
  saleId?: number;
  receivableId?: number;
  description: string;
  movementKind?: string;
}) {
  if (input.account === "card") {
    throw new Error("Use fluxo de cartão na venda.");
  }
  insertMovement({
    account: input.account,
    amount: input.amount,
    movementDate: input.movementDate,
    kind: input.movementKind ?? "receivable",
    description: input.description,
    saleId: input.saleId,
    receivableId: input.receivableId,
  });
}

export function debitAccount(input: {
  account: CashAccountKey;
  amount: number;
  movementDate: string;
  kind: string;
  description: string;
  expenseId?: number;
  transferId?: number;
}) {
  insertMovement({
    account: input.account,
    amount: -Math.abs(input.amount),
    movementDate: input.movementDate,
    kind: input.kind,
    description: input.description,
    expenseId: input.expenseId,
    transferId: input.transferId,
  });
}

export function reverseReceivableCash(receivableId: number) {
  getDb()
    .prepare(`DELETE FROM cash_movements WHERE receivable_id = ? AND kind = 'receivable'`)
    .run(receivableId);
}

export function reverseSaleCash(saleId: number) {
  getDb().prepare(`DELETE FROM cash_movements WHERE sale_id = ?`).run(saleId);
}

export function reverseExpenseCash(expenseId: number) {
  getDb().prepare(`DELETE FROM cash_movements WHERE expense_id = ?`).run(expenseId);
}

export function createAccountTransfer(input: {
  from: CashAccountKey;
  to: CashAccountKey;
  amount: number;
  transferDate: string;
  description?: string;
}) {
  if (input.from === input.to) {
    throw new Error("Contas de origem e destino devem ser diferentes.");
  }
  const amount = roundMoney(input.amount);
  if (amount <= 0) {
    throw new Error("Informe um valor maior que zero.");
  }
  const db = getDb();
  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO cash_transfers (from_account, to_account, amount, transfer_date, description)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        input.from,
        input.to,
        amount,
        input.transferDate,
        input.description?.trim() || null,
      );
    const transferId = Number(result.lastInsertRowid);
    const label = input.description?.trim() || "Transferência entre contas";
    debitAccount({
      account: input.from,
      amount,
      movementDate: input.transferDate,
      kind: "transfer_out",
      description: `${label} → ${input.to}`,
      transferId,
    });
    insertMovement({
      account: input.to,
      amount,
      movementDate: input.transferDate,
      kind: "transfer_in",
      description: `${label} ← ${input.from}`,
      transferId,
    });
  });
  tx();
}

export function listRecentMovements(limit = 80): CashMovementRow[] {
  return getDb()
    .prepare(
      `SELECT * FROM cash_movements ORDER BY movement_date DESC, id DESC LIMIT ?`,
    )
    .all(limit) as CashMovementRow[];
}

export function listCashMovementsForMonth(month: string): CashMovementRow[] {
  return getDb()
    .prepare(
      `SELECT * FROM cash_movements
       WHERE substr(movement_date, 1, 7) = ?
       ORDER BY movement_date DESC, id DESC`,
    )
    .all(month) as CashMovementRow[];
}

export function creditManualPayment(
  account: CashAccountKey,
  amount: number,
  paidAt: string,
  customerId: number,
) {
  creditReceiveAccount({
    account,
    amount,
    movementDate: paidAt,
    description: `Recebimento manual cliente #${customerId}`,
  });
}