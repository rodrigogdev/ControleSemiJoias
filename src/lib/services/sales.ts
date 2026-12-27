import type { ReceiveAccountKey } from "@/lib/types";
import { getDb } from "@/lib/db";
import { roundMoney } from "@/lib/money";
import { buildReceivablePlan } from "@/lib/receivables";
import {
  creditCardSale,
  creditReceiveAccount,
  reverseSaleCash,
} from "@/lib/services/cash";
import { cardNetFromGross } from "@/lib/services/card-fees";
import { useCustomerCredit } from "@/lib/services/customer-credits";
import { getStockItem } from "@/lib/services/stock";
import type {
  CreateSaleInput,
  PaymentInput,
  ReceivableLine,
  Sale,
  SaleLine,
  UpdateSaleInput,
} from "@/lib/types";

export type SaleWithCustomer = Sale & { customer_name: string; customer_phone: string };

export type SaleDetail = SaleWithCustomer & {
  lines: SaleLine[];
  receivables: ReceivableLine[];
};

function loadStockForLines(lineInputs: { stockItemId: number }[]) {
  const items = lineInputs.map((l) => {
    const item = getStockItem(l.stockItemId);
    if (!item) {
      throw new Error("Item de estoque não encontrado.");
    }
    if (item.status !== "available") {
      throw new Error(`Item ${item.code} não está disponível.`);
    }
    return item;
  });
  const ids = items.map((i) => i.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error("Item duplicado na mesma venda.");
  }
  return items;
}

function insertReceivables(saleId: number, payment: PaymentInput, gross: number, saleDate: string) {
  const db = getDb();
  const plan = buildReceivablePlan(gross, saleDate, payment);
  const insert = db.prepare(
    `INSERT INTO receivable_lines (sale_id, sequence, amount, due_date) VALUES (?, ?, ?, ?)`,
  );
  for (const line of plan.lines) {
    insert.run(saleId, line.sequence, line.amount, line.due_date);
  }
  return plan;
}

function requireReceiveAccount(
  payment: PaymentInput,
): ReceiveAccountKey | null {
  const { modality, receiveAccount } = payment;
  if (modality === "avista" || modality === "combinado") {
    if (!receiveAccount) {
      throw new Error("Selecione PIX ou caixa para esta venda.");
    }
    return receiveAccount;
  }
  if (modality === "parcelado") {
    return payment.receiveAccount ?? null;
  }
  return null;
}

export function createSale(input: CreateSaleInput): number {
  if (input.lines.length === 0) {
    throw new Error("Adicione ao menos um item à venda.");
  }
  const items = loadStockForLines(input.lines);
  const gross = roundMoney(
    input.lines.reduce((sum, line, i) => sum + line.salePrice, 0),
  );
  const creditToApply = roundMoney(input.creditToApply ?? 0);
  if (creditToApply > gross + 0.01) {
    throw new Error("Crédito maior que o total da venda.");
  }
  if (creditToApply > 0 && input.payment.modality === "cartao") {
    throw new Error("Crédito do cliente não se aplica a venda no cartão.");
  }
  const amountDue = roundMoney(gross - creditToApply);
  const plan = buildReceivablePlan(amountDue, input.saleDate, input.payment);
  const receiveAccount = requireReceiveAccount(input.payment);
  const netTotal =
    input.payment.modality === "cartao"
      ? cardNetFromGross(amountDue, input.payment.cardInstallments ?? 1)
      : plan.netTotal;
  const db = getDb();

  const tx = db.transaction(() => {
    const saleResult = db
      .prepare(
        `INSERT INTO sales (
          customer_id, sale_date, modality, card_installments, card_settlement,
          anticipation_fee_percent, combinado_monthly_amount, receive_account,
          gross_total, net_total, installment_count, credit_applied
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.customerId,
        input.saleDate,
        input.payment.modality,
        input.payment.cardInstallments ?? null,
        input.payment.cardSettlement ?? null,
        input.payment.anticipationFeePercent ?? null,
        null,
        receiveAccount,
        gross,
        netTotal,
        plan.installmentCount,
        creditToApply,
      );
    const saleId = Number(saleResult.lastInsertRowid);

    const insertLine = db.prepare(
      `INSERT INTO sale_lines (sale_id, stock_item_id, item_code, description, cost, sale_price)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    const markSold = db.prepare(
      `UPDATE stock_items SET status = 'sold', sale_id = ? WHERE id = ? AND status = 'available'`,
    );

    items.forEach((item, i) => {
      const price = input.lines[i].salePrice;
      insertLine.run(saleId, item.id, item.code, item.description, item.purchase_price, price);
      const updated = markSold.run(saleId, item.id);
      if (updated.changes !== 1) {
        throw new Error(`Falha ao reservar item ${item.code}.`);
      }
    });

    insertReceivables(saleId, input.payment, amountDue, input.saleDate);

    if (creditToApply > 0) {
      useCustomerCredit({
        customerId: input.customerId,
        amount: creditToApply,
        entryDate: input.saleDate,
        saleId,
        description: `Venda #${saleId}`,
      });
    }

    if (input.payment.modality === "cartao") {
      const installments = input.payment.cardInstallments ?? 1;
      creditCardSale(saleId, amountDue, installments, input.saleDate);
    }

    if (
      receiveAccount &&
      (input.payment.modality === "avista" || input.payment.modality === "combinado")
    ) {
      if (amountDue > 0) {
        creditReceiveAccount({
          account: receiveAccount,
          amount: amountDue,
          movementDate: input.saleDate,
          saleId,
          description: `Venda #${saleId} ${input.payment.modality}`,
        });
      }
      db.prepare(
        `UPDATE receivable_lines SET status = 'paid', paid_at = ? WHERE sale_id = ?`,
      ).run(input.saleDate, saleId);
    }

    return saleId;
  });

  return tx();
}

export function getSaleDetail(saleId: number): SaleDetail | undefined {
  const db = getDb();
  const sale = db
    .prepare(
      `SELECT s.*, c.name as customer_name, c.phone as customer_phone
       FROM sales s
       JOIN customers c ON c.id = s.customer_id
       WHERE s.id = ?`,
    )
    .get(saleId) as SaleWithCustomer | undefined;
  if (!sale) {
    return undefined;
  }
  const lines = db
    .prepare(`SELECT * FROM sale_lines WHERE sale_id = ? ORDER BY id`)
    .all(saleId) as SaleLine[];
  const receivables = db
    .prepare(`SELECT * FROM receivable_lines WHERE sale_id = ? ORDER BY sequence`)
    .all(saleId) as ReceivableLine[];
  return { ...sale, lines, receivables };
}

export function listSales(filters?: {
  from?: string;
  to?: string;
  month?: string;
  customerId?: number;
  status?: string;
}): SaleWithCustomer[] {
  const db = getDb();
  let sql = `SELECT s.*, c.name as customer_name, c.phone as customer_phone
    FROM sales s JOIN customers c ON c.id = s.customer_id
    WHERE s.sale_date != '1970-01-01'`;
  const params: unknown[] = [];
  if (filters?.from) {
    sql += ` AND s.sale_date >= ?`;
    params.push(filters.from);
  }
  if (filters?.to) {
    sql += ` AND s.sale_date <= ?`;
    params.push(filters.to);
  }
  if (filters?.customerId) {
    sql += ` AND s.customer_id = ?`;
    params.push(filters.customerId);
  }
  if (filters?.status) {
    sql += ` AND s.status = ?`;
    params.push(filters.status);
  }
  if (filters?.month) {
    sql += ` AND substr(s.sale_date, 1, 7) = ?`;
    params.push(filters.month);
  }
  sql += ` ORDER BY s.sale_date DESC, s.id DESC`;
  return db.prepare(sql).all(...params) as SaleWithCustomer[];
}

function saleHasPaidReceivables(saleId: number): boolean {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) as c FROM receivable_lines WHERE sale_id = ? AND status = 'paid'`,
    )
    .get(saleId) as { c: number };
  return row.c > 0;
}

export function updateSale(input: UpdateSaleInput): void {
  const detail = getSaleDetail(input.saleId);
  if (!detail) {
    throw new Error("Venda não encontrada.");
  }
  if (detail.status === "cancelled") {
    throw new Error("Venda cancelada não pode ser editada.");
  }
  if (input.lines.length === 0) {
    throw new Error("A venda precisa de ao menos um item.");
  }

  const paymentChanging = input.payment !== undefined;
  if (paymentChanging && saleHasPaidReceivables(input.saleId)) {
    throw new Error("Não é possível alterar pagamento com parcelas já recebidas.");
  }

  const db = getDb();
  const currentItemIds = new Set(
    detail.lines.map((l) => l.stock_item_id).filter(Boolean) as number[],
  );
  const newItemIds = new Set(input.lines.map((l) => l.stockItemId));

  for (const id of newItemIds) {
    if (!currentItemIds.has(id)) {
      const item = getStockItem(id);
      if (!item || item.status !== "available") {
        throw new Error("Novo item indisponível.");
      }
    }
  }

  const items = input.lines.map((l) => getStockItem(l.stockItemId)!);
  const gross = roundMoney(input.lines.reduce((sum, l) => sum + l.salePrice, 0));

  const tx = db.transaction(() => {
    db.prepare(`UPDATE sales SET customer_id = ?, sale_date = ? WHERE id = ?`).run(
      input.customerId,
      input.saleDate,
      input.saleId,
    );

    for (const line of detail.lines) {
      if (line.stock_item_id && !newItemIds.has(line.stock_item_id)) {
        db.prepare(
          `UPDATE stock_items SET status = 'available', sale_id = NULL WHERE id = ?`,
        ).run(line.stock_item_id);
      }
    }

    db.prepare(`DELETE FROM sale_lines WHERE sale_id = ?`).run(input.saleId);

    const insertLine = db.prepare(
      `INSERT INTO sale_lines (sale_id, stock_item_id, item_code, description, cost, sale_price)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    const markSold = db.prepare(
      `UPDATE stock_items SET status = 'sold', sale_id = ? WHERE id = ?`,
    );

    items.forEach((item, i) => {
      const price = input.lines[i].salePrice;
      insertLine.run(
        input.saleId,
        item.id,
        item.code,
        item.description,
        item.purchase_price,
        price,
      );
      markSold.run(input.saleId, item.id);
    });

    if (paymentChanging && input.payment) {
      const plan = buildReceivablePlan(gross, input.saleDate, input.payment);
      db.prepare(`DELETE FROM receivable_lines WHERE sale_id = ?`).run(input.saleId);
      db.prepare(
        `UPDATE sales SET
          modality = ?, card_installments = ?, card_settlement = ?,
          anticipation_fee_percent = ?, combinado_monthly_amount = ?,
          gross_total = ?, net_total = ?, installment_count = ?
         WHERE id = ?`,
      ).run(
        input.payment.modality,
        input.payment.cardInstallments ?? null,
        input.payment.cardSettlement ?? null,
        input.payment.anticipationFeePercent ?? null,
        null,
        gross,
        plan.netTotal,
        plan.installmentCount,
        input.saleId,
      );
      insertReceivables(input.saleId, input.payment, gross, input.saleDate);
    } else {
      const rows = db
        .prepare(
          `SELECT status FROM receivable_lines WHERE sale_id = ? ORDER BY sequence`,
        )
        .all(input.saleId) as { status: string }[];
      const hasPaid = rows.some((r) => r.status === "paid");
      if (hasPaid && Math.abs(detail.gross_total - gross) > 0.01) {
        throw new Error("Não é possível alterar o total com parcelas já recebidas.");
      }
      if (!hasPaid) {
        db.prepare(`DELETE FROM receivable_lines WHERE sale_id = ?`).run(input.saleId);
        const payment: PaymentInput = {
          modality: detail.modality,
          installmentCount: detail.installment_count ?? undefined,
          cardInstallments: detail.card_installments ?? undefined,
          cardSettlement: detail.card_settlement ?? undefined,
          anticipationFeePercent: detail.anticipation_fee_percent ?? undefined,
        };
        const plan = buildReceivablePlan(gross, input.saleDate, payment);
        db.prepare(
          `UPDATE sales SET gross_total = ?, net_total = ? WHERE id = ?`,
        ).run(gross, plan.netTotal, input.saleId);
        insertReceivables(input.saleId, payment, gross, input.saleDate);
      } else {
        db.prepare(`UPDATE sales SET gross_total = ? WHERE id = ?`).run(gross, input.saleId);
      }
    }
  });

  tx();
}

export function cancelSale(saleId: number): void {
  const detail = getSaleDetail(saleId);
  if (!detail) {
    throw new Error("Venda não encontrada.");
  }
  if (detail.status === "cancelled") {
    return;
  }
  if (saleHasPaidReceivables(saleId)) {
    throw new Error("Cancele ou estorne os recebimentos antes de cancelar a venda.");
  }
  const db = getDb();
  const tx = db.transaction(() => {
    reverseSaleCash(saleId);
    for (const line of detail.lines) {
      if (line.stock_item_id) {
        db.prepare(
          `UPDATE stock_items SET status = 'available', sale_id = NULL WHERE id = ?`,
        ).run(line.stock_item_id);
      }
    }
    db.prepare(`DELETE FROM receivable_lines WHERE sale_id = ?`).run(saleId);
    db.prepare(
      `UPDATE sales SET status = 'cancelled', cancelled_at = datetime('now') WHERE id = ?`,
    ).run(saleId);
  });
  tx();
}

export function salesStatsForMonth(month: string) {
  const db = getDb();
  const sales = db
    .prepare(
      `SELECT COUNT(*) as sales_count, COALESCE(SUM(gross_total), 0) as revenue
       FROM sales
       WHERE status = 'active' AND substr(sale_date, 1, 7) = ?`,
    )
    .get(month) as { sales_count: number; revenue: number };
  const lines = db
    .prepare(
      `SELECT
        COUNT(*) as pieces,
        COALESCE(SUM(sl.cost), 0) as cost,
        COALESCE(SUM(sl.sale_price - sl.cost), 0) as margin
       FROM sale_lines sl
       JOIN sales s ON s.id = sl.sale_id
       WHERE s.status = 'active' AND substr(s.sale_date, 1, 7) = ?`,
    )
    .get(month) as { pieces: number; cost: number; margin: number };
  return {
    sales_count: sales.sales_count,
    revenue: sales.revenue,
    cost: lines.cost,
    margin: lines.margin,
    pieces: lines.pieces,
  };
}

export type SalesPeriodSummary = {
  month: string;
  salesCount: number;
  pieces: number;
  revenue: number;
  cost: number;
  margin: number;
  totalPaid: number;
  totalOpen: number;
  cancelledCount: number;
};

export function getSalesPeriodSummary(month: string): SalesPeriodSummary {
  const db = getDb();
  const stats = salesStatsForMonth(month);
  const receivables = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN r.status = 'paid' THEN r.amount ELSE 0 END), 0) as paid,
        COALESCE(SUM(CASE WHEN r.status = 'open' THEN r.amount ELSE 0 END), 0) as open
       FROM receivable_lines r
       JOIN sales s ON s.id = r.sale_id
       WHERE s.status = 'active' AND substr(s.sale_date, 1, 7) = ?`,
    )
    .get(month) as { paid: number; open: number };
  const cancelled = db
    .prepare(
      `SELECT COUNT(*) as c FROM sales
       WHERE status = 'cancelled' AND substr(sale_date, 1, 7) = ?`,
    )
    .get(month) as { c: number };

  return {
    month,
    salesCount: stats.sales_count,
    pieces: stats.pieces,
    revenue: stats.revenue,
    cost: stats.cost,
    margin: stats.margin,
    totalPaid: receivables.paid,
    totalOpen: receivables.open,
    cancelledCount: cancelled.c,
  };
}