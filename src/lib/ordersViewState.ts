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

/** Load persisted Monitoring Pesanan & Pengiriman filters and page number for the active session. */
export function loadOrdersViewState(): OrdersViewState {
  const defaults = getDefaultOrdersViewState();
  const parsed = readSessionJson<Partial<OrdersViewState>>(STORAGE_KEY);
  if (!parsed) return defaults;

  const orderStatus =
    typeof parsed.orderStatus === 'string' && VALID_ORDER_STATUSES.has(parsed.orderStatus as OrderStatusFilter)
      ? (parsed.orderStatus as OrderStatusFilter)
      : defaults.orderStatus;

  return {
    orderStatus,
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
