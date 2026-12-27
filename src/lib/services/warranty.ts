import type { ReceiveAccountKey } from "@/lib/types";
import { getDb } from "@/lib/db";
import { roundMoney } from "@/lib/money";
import { addCustomerCredit } from "@/lib/services/customer-credits";
import { creditCardSale, creditReceiveAccount } from "@/lib/services/cash";
import { getStockItem } from "@/lib/services/stock";
import type { StockItem } from "@/lib/types";

export type WarrantyExchangeInput = {
  customerId: number;
  exchangeDate: string;
  returnedStockItemId: number;
  newStockItemId: number;
  newSalePrice?: number;
  payment?:
    | { method: "pix" | "wallet"; receiveAccount: ReceiveAccountKey }
    | { method: "card"; cardInstallments: number };
};

type SaleLineRow = {
  id: number;
  sale_id: number;
  sale_price: number;
  customer_id: number;
};

function findSaleLineForReturn(stockItemId: number, customerId: number): SaleLineRow {
  const row = getDb()
    .prepare(
      `SELECT sl.id, sl.sale_id, sl.sale_price, s.customer_id
       FROM sale_lines sl
       JOIN sales s ON s.id = sl.sale_id
       WHERE sl.stock_item_id = ? AND s.status = 'active' AND s.customer_id = ?`,
    )
    .get(stockItemId, customerId) as SaleLineRow | undefined;
  if (!row) {
    throw new Error("Item não pertence a uma venda ativa deste cliente.");
  }
  return row;
}

function adjustOpenReceivablesByDelta(saleId: number, delta: number): void {
  if (Math.abs(delta) < 0.01) {
    return;
  }
  const db = getDb();
  const open = db
    .prepare(
      `SELECT id, amount, sequence FROM receivable_lines
       WHERE sale_id = ? AND status = 'open' ORDER BY due_date DESC, sequence DESC, id DESC`,
    )
    .all(saleId) as { id: number; amount: number; sequence: number }[];

  if (open.length === 0) {
    return;
  }

  let remaining = roundMoney(delta);
  if (remaining > 0) {
    const first = open[open.length - 1];
    db.prepare(`UPDATE receivable_lines SET amount = ? WHERE id = ?`).run(
      roundMoney(first.amount + remaining),
      first.id,
    );
    return;
  }

  for (const rec of open) {
    if (remaining >= -0.01) {
      break;
    }
    const reduce = Math.min(rec.amount, Math.abs(remaining));
    const next = roundMoney(rec.amount - reduce);
    if (next <= 0.01) {
      db.prepare(`DELETE FROM receivable_lines WHERE id = ?`).run(rec.id);
    } else {
      db.prepare(`UPDATE receivable_lines SET amount = ? WHERE id = ?`).run(next, rec.id);
    }
    remaining = roundMoney(remaining + reduce);
  }
}

export function performWarrantyExchange(input: WarrantyExchangeInput): number {
  if (input.returnedStockItemId === input.newStockItemId) {
    throw new Error("Selecione um item novo diferente do devolvido.");
  }
  const returned = getStockItem(input.returnedStockItemId);
  if (!returned || returned.status !== "sold") {
    throw new Error("Item devolvido inválido.");
  }
  const newItem = getStockItem(input.newStockItemId);
  if (!newItem || newItem.status !== "available") {
    throw new Error("Item novo indisponível.");
  }

  const line = findSaleLineForReturn(input.returnedStockItemId, input.customerId);
  const oldPrice = roundMoney(line.sale_price);
  const newPrice = roundMoney(input.newSalePrice ?? newItem.sale_price);
  const diff = roundMoney(newPrice - oldPrice);

  const db = getDb();

  const tx = db.transaction(() => {
    const returnedUpdate = db
      .prepare(
        `UPDATE stock_items SET status = 'defective', sale_id = NULL
         WHERE id = ? AND status = 'sold'`,
      )
      .run(input.returnedStockItemId);
    if (returnedUpdate.changes !== 1) {
      throw new Error("Falha ao registrar devolução.");
    }

    db.prepare(
      `UPDATE sale_lines SET stock_item_id = NULL, description = description || ' (devolvido garantia)'
       WHERE id = ?`,
    ).run(line.id);

    db.prepare(`UPDATE sales SET gross_total = gross_total - ? WHERE id = ?`).run(
      oldPrice,
      line.sale_id,
    );

    const insertLine = db.prepare(
      `INSERT INTO sale_lines (sale_id, stock_item_id, item_code, description, cost, sale_price)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    insertLine.run(
      line.sale_id,
      newItem.id,
      newItem.code,
      newItem.description,
      newItem.purchase_price,
      newPrice,
    );

    const sold = db
      .prepare(
        `UPDATE stock_items SET status = 'sold', sale_id = ? WHERE id = ? AND status = 'available'`,
      )
      .run(line.sale_id, newItem.id);
    if (sold.changes !== 1) {
      throw new Error("Falha ao entregar item novo.");
    }

    db.prepare(`UPDATE sales SET gross_total = gross_total + ? WHERE id = ?`).run(
      newPrice,
      line.sale_id,
    );

    adjustOpenReceivablesByDelta(line.sale_id, diff);

    let settlement: "even" | "customer_paid" | "store_credit" = "even";
    if (diff > 0.01) {
      settlement = "customer_paid";
      if (!input.payment) {
        throw new Error("Informe como o cliente pagou a diferença.");
      }
      if (input.payment.method === "card") {
        creditCardSale(
          line.sale_id,
          diff,
          input.payment.cardInstallments,
          input.exchangeDate,
        );
      } else {
        creditReceiveAccount({
          account: input.payment.receiveAccount,
          amount: diff,
          movementDate: input.exchangeDate,
          saleId: line.sale_id,
          movementKind: "warranty_payment",
          description: `Garantia/troca venda #${line.sale_id}`,
        });
      }
    } else if (diff < -0.01) {
      settlement = "store_credit";
    }

    const exResult = db
      .prepare(
        `INSERT INTO warranty_exchanges (
          customer_id, sale_id, returned_sale_line_id, returned_stock_item_id,
          returned_sale_price, new_stock_item_id, new_sale_price, price_difference,
          exchange_date, settlement
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.customerId,
        line.sale_id,
        line.id,
        input.returnedStockItemId,
        oldPrice,
        newItem.id,
        newPrice,
        diff,
        input.exchangeDate,
        settlement,
      );
    const exchangeId = Number(exResult.lastInsertRowid);

    if (diff < -0.01) {
      addCustomerCredit({
        customerId: input.customerId,
        amount: Math.abs(diff),
        entryDate: input.exchangeDate,
        kind: "exchange",
        description: `Troca garantia item ${returned.code} → ${newItem.code}`,
        saleId: line.sale_id,
        warrantyExchangeId: exchangeId,
      });
    }

    return exchangeId;
  });

  return tx();
}

export function listCustomerSoldItems(customerId: number) {
  return getDb()
    .prepare(
      `SELECT si.*, sl.sale_price as sold_price, sl.sale_id
       FROM stock_items si
       JOIN sale_lines sl ON sl.stock_item_id = si.id
       JOIN sales s ON s.id = sl.sale_id
       WHERE s.customer_id = ? AND s.status = 'active' AND si.status = 'sold'
       ORDER BY si.code COLLATE NOCASE`,
    )
    .all(customerId) as (StockItem & { sold_price: number; sale_id: number })[];
}