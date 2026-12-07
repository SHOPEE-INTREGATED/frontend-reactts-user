export interface User {
  id: number;
  name: string;
  email: string;
}

export interface ShopeeShopSummary {
  id: number;
  shop_id: number;
  shop_name: string;
  region?: string;
  status: string;
  is_sandbox: boolean;
  last_synced_at: string | null;
  auth_expires_at: string | null;
  token_expires_at?: string | null;
  refresh_token_expires_at?: string | null;
}

export interface PeriodSummary {
  period: { from: string; to: string };
  total_orders: number;
  completed_orders: number;
  pending_shipment_orders: number;
  gross_sales: number;
  escrow_total: number;
  total_shopee_deductions: number;
  total_hpp: number;
  gross_profit: number;
  operational_expenses: number;
  net_profit: number;
  net_margin_percent: number;
}

export interface SalesTrendPoint {
  bucket: string;
  orders_count: number;
  gross_sales: number;
  gross_profit: number;
  expenses: number;
  net_profit: number;
}

export interface ExtraFeeItem {
  name: string;
  type: 'percent' | 'fixed';
  value: number;
}

export interface ProgramFeeItem {
  key: string;
  label: string;
  enabled: boolean;
  rate: number;
}

export interface ShopFeeConfig {
  id: number;
  shopee_shop_id: number | null;
  name: string;
  is_default: boolean;
  is_active: boolean;
  commission_rate: number;
  service_fee_rate: number;
  transaction_fee_rate: number;
  ads_buffer_rate: number;
  fixed_fee_per_order: number;
  extra_fees: ExtraFeeItem[] | null;
  program_fees?: ProgramFeeItem[];
  effective_from: string | null;
  notes: string | null;
}

export interface FeeDriftAlert {
  id: number;
  shopee_shop_id: number;
  shop_fee_config_id: number | null;
  configured_rate: number;
  observed_rate: number;
  configured_fixed_fee: number;
  observed_fixed_fee: number;
  sample_order_count: number;
  status: 'pending' | 'applied' | 'dismissed';
  detected_at: string;
  resolved_at: string | null;
  details: Record<string, number | string> | null;
  fee_config?: ShopFeeConfig;
}

export interface DashboardResponse {
  shop: ShopeeShopSummary;
  kpi_today: PeriodSummary;
  kpi_week: PeriodSummary;
  kpi_month: PeriodSummary;
  period?: { from: string; to: string; days: number; is_custom: boolean };
  period_summary: PeriodSummary;
  sales_trend: SalesTrendPoint[];
  pending_drift_alert: FeeDriftAlert | null;
  alerts: {
    ready_to_ship_count: number;
    processed_orders_count: number;
    low_stock_threshold: number;
    low_stock_count: number;
    out_of_stock_count: number;
  };
}

export interface HppHistory {
  id: number;
  old_hpp: number;
  new_hpp: number;
  old_packaging_cost: number;
  new_packaging_cost: number;
  note: string | null;
  created_at: string;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  shopee_model_id: number;
  sku: string | null;
  variant_name: string;
  original_price: number;
  current_price: number;
  stock: number;
  hpp_amount: number;
  packaging_cost: number;
  target_margin_percent: number;
  shopee_fee_schema?: {
    commission_rate: number;
    service_fee_rate: number;
    transaction_fee_rate?: number;
    ads_buffer_rate?: number;
    fixed_fee_per_order: number;
    program_fees?: ProgramFeeItem[];
  } | null;
  hpp_histories?: HppHistory[];
  product?: {
    id: number;
    item_name: string;
    status?: string;
  };
}

export interface Product {
  id: number;
  shopee_item_id: number;
  item_name: string;
  item_sku: string | null;
  image_url: string | null;
  status: string;
  has_model: boolean;
  total_sold_shopee: number;
  views: number;
  likes: number;
  rating_star: number | null;
  variants: ProductVariant[];
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ProductRankingRow {
  variant_id: number;
  product_id: number;
  product_status?: string;
  sku: string | null;
  item_name: string;
  variant_name: string;
  original_price?: number;
  current_price: number;
  unit_hpp: number;
  stock: number;
  trapped_capital: number;
  qty_sold_period: number;
  total_sold_shopee: number;
  revenue_period: number;
  estimated_margin_percent: number;
  last_sold_at: string | null;
  quadrant_label?: string;
}

export interface HppTableRow {
  id: number;
  product_id: number;
  sku: string | null;
  variant_name: string;
  original_price: number;
  current_price: number;
  stock: number;
  hpp_amount: number;
  packaging_cost: number;
  unit_hpp: number;
  trapped_capital: number;
  target_margin_percent: number;
  shopee_fee_schema?: ProductVariant['shopee_fee_schema'];
  product: {
    id: number;
    item_name: string;
    status?: string;
  } | null;
}

export interface OrderItem {
  id: number;
  sku_snapshot: string | null;
  item_name_snapshot: string;
  variant_name_snapshot: string | null;
  quantity: number;
  original_price: number;
  selling_price: number;
  hpp_snapshot: number;
  packaging_cost_snapshot: number;
}

export interface OrderFinancial {
  seller_gross_sales: number;
  escrow_amount: number;
  commission_fee: number;
  service_fee: number;
  seller_transaction_fee: number;
  campaign_fee: number;
  voucher_from_seller: number;
  seller_coin_cash_back: number;
  seller_discount: number;
  implicit_total_deduction: number;
  total_hpp: number;
  gross_profit: number;
  is_estimated: boolean;
}

export interface Order {
  id: number;
  shopee_order_sn: string;
  order_status: string;
  internal_fulfillment_status: string;
  buyer_username: string | null;
  recipient_name: string | null;
  shipping_carrier: string | null;
  tracking_number: string | null;
  total_amount: number;
  order_created_at: string;
  completed_at: string | null;
  items: OrderItem[];
  financial: OrderFinancial | null;
}

export interface OperationalExpense {
  id: number;
  expense_date: string;
  category: 'ads' | 'salary' | 'rent' | 'packaging_bulk' | 'other';
  amount: number;
  description: string | null;
}
