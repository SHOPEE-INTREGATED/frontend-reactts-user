import { createDefaultPeriodState, type PeriodFilterState } from '@/lib/period';
import {
  parsePeriodFilterState,
  parsePositiveIntPage,
  readSessionJson,
  removeSessionKey,
  writeSessionJson,
} from '@/lib/sessionStorage';

export interface StrategyViewState {
  period: PeriodFilterState;
  page: number;
}

const STORAGE_KEY = 'gf_strategy_view_state_v1';

/** Return the initial default view state for Grafik Strategi Penjualan. */
export function getDefaultStrategyViewState(): StrategyViewState {
  return {
    period: createDefaultPeriodState('30'),
    page: 1,
  };
}

/** Load persisted Grafik Strategi Penjualan analysis period and table page for the active session. */
export function loadStrategyViewState(): StrategyViewState {
  const defaults = getDefaultStrategyViewState();
  const parsed = readSessionJson<Partial<StrategyViewState>>(STORAGE_KEY);
  if (!parsed) return defaults;

  return {
    period: parsePeriodFilterState(parsed.period, '30'),
    page: parsePositiveIntPage(parsed.page, defaults.page),
  };
}

/** Persist Grafik Strategi Penjualan analysis period and table page in sessionStorage. */
export function saveStrategyViewState(state: StrategyViewState): void {
  writeSessionJson(STORAGE_KEY, state);
}

/** Clear saved Grafik Strategi Penjualan state on logout or unauthorized session reset. */
export function clearStrategyViewState(): void {
  removeSessionKey(STORAGE_KEY);
}
