import type { CashAccountKey, ReceiveAccountKey } from "@/lib/cash-accounts";

export type SaleModality = "avista" | "parcelado" | "cartao" | "combinado";
export type { ReceiveAccountKey };
export type CardSettlement = "monthly" | "anticipated";
export type SaleStatus = "active" | "cancelled";
export type StockStatus = "available" | "sold" | "defective";
export type ReceivableStatus = "open" | "paid";

export type Customer = {
  id: number;
  name: string;
  phone: string;
  created_at: string;
};

export type StockItem = {
  id: number;
  code: string;
  description: string;
  category: string | null;
  order_number: string | null;
  supplier: string | null;
  purchase_price: number;
  sale_price: number;
  entry_date: string;
  status: StockStatus;
  sale_id: number | null;
  created_at: string;
};

export type Sale = {
  id: number;
  customer_id: number;
  sale_date: string;
  modality: SaleModality;
  card_installments: number | null;
  card_settlement: CardSettlement | null;
  anticipation_fee_percent: number | null;
  gross_total: number;
  net_total: number;
  installment_count: number | null;
  combinado_monthly_amount: number | null;
  receive_account: ReceiveAccountKey | null;
  credit_applied: number;
  status: SaleStatus;
  cancelled_at: string | null;
  created_at: string;
};

export type SaleLine = {
  id: number;
  sale_id: number;
  stock_item_id: number | null;
  item_code: string;
  description: string;
  cost: number;
  sale_price: number;
};

export type ReceivableLine = {
  id: number;
  sale_id: number;
  sequence: number;
  amount: number;
  due_date: string;
  status: ReceivableStatus;
  paid_at: string | null;
};

export type Expense = {
  id: number;
  description: string;
  amount: number;
  payment_method: string;
  cash_account: CashAccountKey | null;
  expense_date: string;
  created_at: string;
};

export type PaymentInput = {
  modality: SaleModality;
  installmentCount?: number;
  cardInstallments?: number;
  cardSettlement?: CardSettlement;
  anticipationFeePercent?: number;
  receiveAccount?: ReceiveAccountKey;
};

export type SaleLineInput = {
  stockItemId: number;
  salePrice: number;
};

export type CreateSaleInput = {
  customerId: number;
  saleDate: string;
  lines: SaleLineInput[];
  payment: PaymentInput;
  creditToApply?: number;
};

export type UpdateSaleInput = {
  saleId: number;
  customerId: number;
  saleDate: string;
  lines: SaleLineInput[];
  payment?: PaymentInput;
};