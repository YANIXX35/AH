export type ModuleKey = 'dashboard' | 'invoicing' | 'treasury' | 'stock' | 'accounting' | 'support';

export type User = {
  id: number;
  name: string;
  email: string;
  company_name: string | null;
  currency: string;
  is_premium: boolean;
  premium_ends_at: string | null;
  must_change_password: boolean;
  modules: Record<ModuleKey, boolean>;
};

export type Paginated<T> = {
  data: T[];
  meta: { current_page: number; last_page: number; total: number; unread?: number };
};

export type TreasuryTransaction = {
  id: number;
  type: 'encaissement' | 'decaissement';
  description: string;
  amount: number;
  date: string | null;
  status: 'planifie' | 'effectue' | 'annule';
  reference: string | null;
  payment_method: string | null;
};

export type AccountingDocument = {
  id: number;
  name: string;
  type: string | null;
  status: 'validated' | 'pending_validation' | 'ocr_failed' | string;
  confidence: number | null;
  amount: number | null;
  created_at: string | null;
};

export type Dashboard = {
  period_label: string;
  kpis: {
    turnover_month: number;
    turnover_year: number;
    cash_balance: number;
    projected_balance: number;
    cash_in_month: number;
    cash_out_month: number;
    documents_count: number;
    pending_documents_count: number;
  };
  charts: {
    labels: string[];
    cash_in: number[];
    cash_out: number[];
    turnover_labels: string[];
    turnover: number[];
  };
  latest_transactions: TreasuryTransaction[];
  recent_documents: AccountingDocument[];
};

export type InvoiceStatus = 'unpaid' | 'partially_paid' | 'paid' | 'cancelled' | 'draft';

export type Invoice = {
  id: number;
  number: string;
  client_name: string;
  issue_date: string | null;
  due_date: string | null;
  currency: string;
  total_amount: number;
  amount_paid: number;
  amount_due: number;
  status: InvoiceStatus;
  is_overdue: boolean;
};

export type InvoiceDetail = Invoice & {
  client_contact: string | null;
  client_address: string | null;
  client_tax_id: string | null;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  notes: string | null;
  items: { description: string; quantity: number; unit_price: number; line_total: number }[];
  payments: { amount: number; paid_at: string | null; method: string | null; reference: string | null }[];
};

export type InvoiceList = Paginated<Invoice> & { totals: { outstanding: number; overdue_count: number } };

export type TreasurySummary = {
  date_from: string;
  date_to: string;
  opening_balance: number;
  balance: number;
  actual_balance: number;
  cash_in: number;
  cash_out: number;
  planned_cash_in: number;
  planned_cash_out: number;
  month_end_projection: number;
  autonomy_days: number | null;
  daily_balances: { date: string; balance: number }[];
};

export type StockProduct = {
  id: number;
  sku: string | null;
  name: string;
  unit: string | null;
  quantity_on_hand: number;
  average_cost: number;
  sale_price: number | null;
  reorder_threshold: number | null;
  is_low_stock: boolean;
};

export type StockProductDetail = StockProduct & {
  movements: {
    id: number;
    type: 'entree' | 'sortie' | 'ajustement';
    quantity: number;
    quantity_after: number;
    unit_cost: number | null;
    date: string | null;
    reason: string | null;
  }[];
};

export type StockList = Paginated<StockProduct> & { totals: { stock_value: number; low_stock_count: number } };

export type AppNotification = {
  id: number;
  title: string;
  body: string | null;
  type: string | null;
  read: boolean;
  created_at: string | null;
};

export type UploadResult = {
  data: AccountingDocument[];
  summary: { created: number; duplicates: number; failed: number; auto_validated: number; pending_review: number };
};
