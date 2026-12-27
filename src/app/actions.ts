"use server";

import fs from "node:fs";
import { revalidatePath } from "next/cache";
import { getDbPath, resetDatabase, restoreDatabase } from "@/lib/db";
import { importWorkbook } from "@/lib/import/excel";
import { rebuildReceivablesFromWorkbook } from "@/lib/import/rebuild-receivables";
import {
  createCustomer,
  deleteCustomer,
  updateCustomer,
} from "@/lib/services/customers";
import type { CashAccountKey } from "@/lib/cash-accounts";
import { isCashAccountKey } from "@/lib/cash-accounts";
import { createAccountTransfer } from "@/lib/services/cash";
import { saveCardFeeRates } from "@/lib/services/card-fees";
import { createExpense, deleteExpense } from "@/lib/services/expenses";
import {
  applyManualCustomerPayment,
  markReceivableOpen,
  markReceivablePaid,
} from "@/lib/services/receivables";
import {
  cancelSale,
  createSale,
  updateSale,
} from "@/lib/services/sales";
import {
  createStockBatch,
  createStockItem,
  updateStockItem,
} from "@/lib/services/stock";
import type { WarrantyExchangeInput } from "@/lib/services/warranty";
import { listCustomerSoldItems, performWarrantyExchange } from "@/lib/services/warranty";
import type { CreateSaleInput, UpdateSaleInput } from "@/lib/types";

function revalidateAll() {
  const paths = [
    "/",
    "/vender",
    "/vendas",
    "/estoque",
    "/compras",
    "/clientes",
    "/recebimentos",
    "/caixa",
    "/despesas",
    "/relatorios",
    "/configuracoes",
    "/garantia",
  ];
  paths.forEach((p) => revalidatePath(p));
}

export async function saveCustomerAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  const id = formData.get("id");
  const name = String(formData.get("name") ?? "");
  const phone = String(formData.get("phone") ?? "");
  if (!name.trim() || !phone.trim()) {
    return { error: "Nome e telefone são obrigatórios." };
  }
  try {
    if (id) {
      updateCustomer(Number(id), name, phone);
    } else {
      createCustomer(name, phone);
    }
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro ao salvar cliente." };
  }
}

export async function deleteCustomerAction(id: number) {
  try {
    deleteCustomer(id);
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Erro ao excluir.",
    };
  }
}

export async function saveStockItemAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  try {
    const id = formData.get("id");
    const payload = {
      code: String(formData.get("code") ?? ""),
      description: String(formData.get("description") ?? ""),
      category: String(formData.get("category") ?? ""),
      orderNumber: String(formData.get("orderNumber") ?? ""),
      supplier: String(formData.get("supplier") ?? ""),
      purchasePrice: Number(formData.get("purchasePrice")),
      salePrice: Number(formData.get("salePrice")),
      entryDate: String(formData.get("entryDate") ?? ""),
    };
    if (!payload.description.trim()) {
      return { error: "Descrição é obrigatória." };
    }
    const cashRaw = String(formData.get("cashAccount") ?? "pix");
    const cashAccount = isCashAccountKey(cashRaw) ? cashRaw : "pix";
    if (id) {
      updateStockItem(Number(id), {
        description: payload.description,
        category: payload.category || undefined,
        orderNumber: payload.orderNumber,
        supplier: payload.supplier,
        purchasePrice: payload.purchasePrice,
        salePrice: payload.salePrice,
        entryDate: payload.entryDate || undefined,
      });
    } else {
      createStockItem({
        description: payload.description,
        category: payload.category || undefined,
        orderNumber: payload.orderNumber,
        supplier: payload.supplier,
        purchasePrice: payload.purchasePrice,
        salePrice: payload.salePrice,
        entryDate: payload.entryDate || undefined,
        code: payload.code.trim() || undefined,
        cashAccount,
      });
    }
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro ao salvar item." };
  }
}

export async function saveStockBatchAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; ok?: boolean; created?: number }> {
  try {
    const raw = String(formData.get("linesJson") ?? "[]");
    const lines = JSON.parse(raw) as {
      description: string;
      category?: string;
      purchasePrice: number;
      salePrice: number;
    }[];
    const cashRaw = String(formData.get("cashAccount") ?? "pix");
    const cashAccount = isCashAccountKey(cashRaw) ? cashRaw : "pix";
    const created = createStockBatch(
      {
        orderNumber: String(formData.get("orderNumber") ?? ""),
        supplier: String(formData.get("supplier") ?? ""),
        entryDate: String(formData.get("entryDate") ?? ""),
        cashAccount,
      },
      lines,
    );
    revalidateAll();
    return { ok: true, created };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro na entrada de estoque." };
  }
}

export async function createSaleAction(input: CreateSaleInput) {
  try {
    const id = createSale(input);
    revalidateAll();
    return { ok: true as const, saleId: id };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Erro ao registrar venda.",
    };
  }
}

export async function warrantyExchangeAction(input: WarrantyExchangeInput) {
  try {
    performWarrantyExchange(input);
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Erro ao registrar troca.",
    };
  }
}

export async function listCustomerSoldItemsAction(customerId: number) {
  try {
    const items = listCustomerSoldItems(customerId);
    return { ok: true as const, items };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro." };
  }
}

export async function updateSaleAction(input: UpdateSaleInput) {
  try {
    updateSale(input);
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Erro ao atualizar venda.",
    };
  }
}

export async function cancelSaleAction(saleId: number) {
  try {
    cancelSale(saleId);
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Erro ao cancelar venda.",
    };
  }
}

export async function markPaidAction(
  receivableId: number,
  paidAt?: string,
  receiveAccount?: "pix" | "wallet",
) {
  try {
    markReceivablePaid(receivableId, paidAt, receiveAccount);
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro." };
  }
}

export async function markOpenAction(receivableId: number) {
  try {
    markReceivableOpen(receivableId);
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro." };
  }
}

export async function registerManualPaymentAction(input: {
  customerId: number;
  amount: number;
  paidAt: string;
  receiveAccount: "pix" | "wallet";
}) {
  try {
    applyManualCustomerPayment(
      input.customerId,
      input.amount,
      input.paidAt,
      input.receiveAccount,
    );
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Erro ao registrar pagamento.",
    };
  }
}

export async function saveExpenseAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  try {
    const cashRaw = String(formData.get("cashAccount") ?? "pix");
    const cashAccount = isCashAccountKey(cashRaw) ? cashRaw : "pix";
    createExpense({
      description: String(formData.get("description") ?? ""),
      amount: Number(formData.get("amount")),
      paymentMethod: String(formData.get("paymentMethod") ?? "Pix"),
      cashAccount,
      expenseDate: String(formData.get("expenseDate") ?? ""),
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro ao salvar despesa." };
  }
}

export async function deleteExpenseAction(id: number) {
  deleteExpense(id);
  revalidateAll();
  return { ok: true as const };
}

export async function importExcelAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; ok?: boolean; result?: ReturnType<typeof importWorkbook> extends infer R ? R : never }> {
  try {
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return { error: "Selecione um arquivo Excel." };
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = importWorkbook(buffer);
    revalidateAll();
    return { ok: true, result };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Falha na importação." };
  }
}

export async function rebuildReceivablesAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; ok?: boolean; lines?: number }> {
  try {
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return { error: "Selecione o arquivo Excel." };
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const lines = rebuildReceivablesFromWorkbook(buffer);
    revalidateAll();
    return { ok: true, lines };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Falha ao reconstruir recebimentos.",
    };
  }
}

export async function clearDatabaseAction(): Promise<{ ok: true } | { error: string }> {
  try {
    resetDatabase();
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Falha ao apagar dados." };
  }
}

export async function restoreBackupAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  try {
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return { error: "Selecione um arquivo de backup (.db)." };
    }
    if (!file.name.toLowerCase().endsWith(".db")) {
      return { error: "O arquivo deve ter extensão .db." };
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    restoreDatabase(buffer);
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Falha ao restaurar backup." };
  }
}

export async function saveCardFeesAction(
  rates: { installments: number; fee_percent: number }[],
) {
  try {
    saveCardFeeRates(rates);
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro ao salvar taxas." };
  }
}

export async function createTransferAction(input: {
  from: CashAccountKey;
  to: CashAccountKey;
  amount: number;
  transferDate: string;
  description?: string;
}) {
  try {
    createAccountTransfer(input);
    revalidateAll();
    return { ok: true as const };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro na transferência." };
  }
}

export async function exportBackupAction(): Promise<{ data: string; filename: string }> {
  const path = getDbPath();
  if (!fs.existsSync(path)) {
    throw new Error("Banco de dados não encontrado.");
  }
  const buffer = fs.readFileSync(path);
  return {
    data: buffer.toString("base64"),
    filename: `backup-semi-joias-${new Date().toISOString().slice(0, 10)}.db`,
  };
}