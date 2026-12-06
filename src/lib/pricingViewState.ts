import {
  parsePositiveIntPage,
  parseProductStatusFilter,
  readSessionJson,
  removeSessionKey,
  writeSessionJson,
  type ProductStatusFilter,
} from '@/lib/sessionStorage';

export type PricingTabId = 'simulator' | 'hpp_table';

export interface PricingViewState {
  activeTab: PricingTabId;
  search: string;
  statusFilter: ProductStatusFilter;
  page: number;
}

const STORAGE_KEY = 'gf_pricing_view_state_v1';

/** Return the initial default view state for Perhitungan HPP. */
export function getDefaultPricingViewState(): PricingViewState {
  return {
    activeTab: 'simulator',
    search: '',
    statusFilter: 'ALL',
    page: 1,
  };
}

/** Load persisted Perhitungan HPP active tab and Data HPP Produk table filters for the session. */
export function loadPricingViewState(): PricingViewState {
  const defaults = getDefaultPricingViewState();
  const parsed = readSessionJson<Partial<PricingViewState>>(STORAGE_KEY);
  if (!parsed) return defaults;

  return {
    activeTab: parsed.activeTab === 'hpp_table' ? 'hpp_table' : defaults.activeTab,
    search: typeof parsed.search === 'string' ? parsed.search : defaults.search,
    statusFilter: parseProductStatusFilter(parsed.statusFilter, defaults.statusFilter),
    page: parsePositiveIntPage(parsed.page, defaults.page),
  };
}

/** Update stored Perhitungan HPP view state using a functional patch. */
export function updatePricingViewState(
  updater: (prev: PricingViewState) => PricingViewState,
): PricingViewState {
  const next = updater(loadPricingViewState());
  writeSessionJson(STORAGE_KEY, next);
  return next;
}

/** Clear saved Perhitungan HPP view state on logout or unauthorized session reset. */
export function clearPricingViewState(): void {
  removeSessionKey(STORAGE_KEY);
}
