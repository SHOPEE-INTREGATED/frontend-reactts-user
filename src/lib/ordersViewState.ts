import {
  parsePositiveIntPage,
  readSessionJson,
  removeSessionKey,
  writeSessionJson,
} from '@/lib/sessionStorage';

export type OrderStatusFilter = 'ALL' | 'READY_TO_SHIP' | 'PROCESSED' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED';

export interface OrdersViewState {
  orderStatus: OrderStatusFilter;
  search: string;
  page: number;
}

const STORAGE_KEY = 'gf_orders_view_state_v1';
const VALID_ORDER_STATUSES = new Set<OrderStatusFilter>([
  'ALL',
  'READY_TO_SHIP',
  'PROCESSED',
  'SHIPPED',
  'COMPLETED',
  'CANCELLED',
]);

/** Return the initial default view state for Monitoring Pesanan & Pengiriman. */
export function getDefaultOrdersViewState(): OrdersViewState {
  return {
    orderStatus: 'ALL',
    search: '',
    page: 1,
  };
}

/** Validate a candidate order status filter value against supported Shopee statuses. */
export function parseOrderStatusFilter(value: unknown): OrderStatusFilter | null {
  if (typeof value !== 'string') return null;
  const normalized = value.toUpperCase();
  return VALID_ORDER_STATUSES.has(normalized as OrderStatusFilter)
    ? (normalized as OrderStatusFilter)
    : null;
}

/** Load persisted Monitoring Pesanan & Pengiriman filters and page number for the active session. */
export function loadOrdersViewState(): OrdersViewState {
  const defaults = getDefaultOrdersViewState();
  const parsed = readSessionJson<Partial<OrdersViewState>>(STORAGE_KEY);
  if (!parsed) return defaults;

  return {
    orderStatus: parseOrderStatusFilter(parsed.orderStatus) ?? defaults.orderStatus,
    search: typeof parsed.search === 'string' ? parsed.search : defaults.search,
    page: parsePositiveIntPage(parsed.page, defaults.page),
  };
}

/** Persist Monitoring Pesanan & Pengiriman filters and pagination in sessionStorage. */
export function saveOrdersViewState(state: OrdersViewState): void {
  writeSessionJson(STORAGE_KEY, state);
}

/** Clear saved Monitoring Pesanan & Pengiriman view state on logout or unauthorized session reset. */
export function clearOrdersViewState(): void {
  removeSessionKey(STORAGE_KEY);
}
