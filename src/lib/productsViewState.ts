import { createDefaultPeriodState, type PeriodFilterState } from '@/lib/period';
import {
  parsePositiveIntPage,
  parseProductStatusFilter,
  readSessionJson,
  removeSessionKey,
  writeSessionJson,
  type ProductStatusFilter,
} from '@/lib/sessionStorage';

export type { ProductStatusFilter };
export type ProductSortOrder = 'asc' | 'desc';

export interface ProductsViewState {
  search: string;
  statusFilter: ProductStatusFilter;
  sort: ProductSortOrder;
  period: PeriodFilterState;
  page: number;
  editingPrices: Record<number, string>;
  editingStocks: Record<number, string>;
}

const STORAGE_KEY = 'gf_products_view_state_v1';
const VALID_PRESETS = new Set(['7', '30', '90', 'custom']);

function parseNumericKeyStringMap(raw: unknown): Record<number, string> {
  const result: Record<number, string> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [k, v] of Object.entries(raw)) {
    const numericKey = Number(k);
    if (Number.isInteger(numericKey) && typeof v === 'string') {
      result[numericKey] = v;
    }
  }
  return result;
}

/** Return the initial default view state for Produk dan Penjualan. */
export function getDefaultProductsViewState(): ProductsViewState {
  return {
    search: '',
    statusFilter: 'ALL',
    sort: 'asc',
    period: createDefaultPeriodState('30'),
    page: 1,
    editingPrices: {},
    editingStocks: {},
  };
}

/** Load persisted Produk dan Penjualan filters, pagination, and active inline edit drafts for the session. */
export function loadProductsViewState(): ProductsViewState {
  const defaults = getDefaultProductsViewState();
  const parsed = readSessionJson<Partial<ProductsViewState>>(STORAGE_KEY);
  if (!parsed) return defaults;

  const rawPeriod = parsed.period;
  const period: PeriodFilterState =
    rawPeriod &&
    typeof rawPeriod === 'object' &&
    VALID_PRESETS.has(rawPeriod.preset) &&
    typeof rawPeriod.from === 'string' &&
    typeof rawPeriod.to === 'string'
      ? { preset: rawPeriod.preset, from: rawPeriod.from, to: rawPeriod.to }
      : defaults.period;

  return {
    search: typeof parsed.search === 'string' ? parsed.search : defaults.search,
    statusFilter: parseProductStatusFilter(parsed.statusFilter, defaults.statusFilter),
    sort: parsed.sort === 'desc' ? 'desc' : 'asc',
    period,
    page: parsePositiveIntPage(parsed.page, defaults.page),
    editingPrices: parseNumericKeyStringMap(parsed.editingPrices),
    editingStocks: parseNumericKeyStringMap(parsed.editingStocks),
  };
}

/** Persist Produk dan Penjualan filters, pagination, and active inline edit drafts in sessionStorage. */
export function saveProductsViewState(state: ProductsViewState): void {
  writeSessionJson(STORAGE_KEY, state);
}

/** Clear saved Produk dan Penjualan view state on logout or unauthorized session reset. */
export function clearProductsViewState(): void {
  removeSessionKey(STORAGE_KEY);
}
