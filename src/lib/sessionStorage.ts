import { createDefaultPeriodState, type PeriodFilterState } from '@/lib/period';

export type ProductStatusFilter = 'ALL' | 'NORMAL' | 'UNLIST';
export type ProductStockFilter = 'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'AVAILABLE';

const VALID_PRODUCT_STATUSES = new Set<ProductStatusFilter>(['ALL', 'NORMAL', 'UNLIST']);
const VALID_PRODUCT_STOCK_FILTERS = new Set<ProductStockFilter>(['ALL', 'LOW_STOCK', 'OUT_OF_STOCK', 'AVAILABLE']);
const VALID_PERIOD_PRESETS = new Set(['today', 'yesterday', '7', '30', '90', 'custom']);

/** Safely read and JSON-parse a key from browser sessionStorage. */
export function readSessionJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as T) : null;
  } catch {
    return null;
  }
}

/** Safely serialize and save a value to browser sessionStorage. */
export function writeSessionJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/** Safely remove a key from browser sessionStorage. */
export function removeSessionKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors cleanly
  }
}

/** Normalize a stored product status filter against allowed Shopee statuses. */
export function parseProductStatusFilter(value: unknown, fallback: ProductStatusFilter = 'ALL'): ProductStatusFilter {
  if (typeof value !== 'string') return fallback;
  const normalized = value.toUpperCase();
  return VALID_PRODUCT_STATUSES.has(normalized as ProductStatusFilter)
    ? (normalized as ProductStatusFilter)
    : fallback;
}

/** Normalize a stored product stock tier filter against allowed stock buckets. */
export function parseProductStockFilter(value: unknown, fallback: ProductStockFilter = 'ALL'): ProductStockFilter {
  if (typeof value !== 'string') return fallback;
  const normalized = value.toUpperCase();
  return VALID_PRODUCT_STOCK_FILTERS.has(normalized as ProductStockFilter)
    ? (normalized as ProductStockFilter)
    : fallback;
}

/** Normalize a stored pagination page index to a positive integer. */
export function parsePositiveIntPage(value: unknown, fallback = 1): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : fallback;
}

/** Validate a stored PeriodFilterState object, falling back safely to default lookback days. */
export function parsePeriodFilterState(value: unknown, defaultDays: '7' | '30' | '90' = '30'): PeriodFilterState {
  if (value && typeof value === 'object') {
    const raw = value as Partial<PeriodFilterState>;
    if (
      typeof raw.preset === 'string' &&
      VALID_PERIOD_PRESETS.has(raw.preset) &&
      typeof raw.from === 'string' &&
      typeof raw.to === 'string'
    ) {
      return {
        preset: raw.preset as PeriodFilterState['preset'],
        from: raw.from,
        to: raw.to,
      };
    }
  }

  return createDefaultPeriodState(defaultDays);
}
