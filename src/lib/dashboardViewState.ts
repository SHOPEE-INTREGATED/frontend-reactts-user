import { createDefaultPeriodState, type PeriodFilterState } from '@/lib/period';
import {
  parsePeriodFilterState,
  readSessionJson,
  removeSessionKey,
  writeSessionJson,
} from '@/lib/sessionStorage';

export interface DashboardViewState {
  period: PeriodFilterState;
}

const STORAGE_KEY = 'gf_dashboard_view_state_v1';

/** Return the initial default view state for Dashboard margin & trend analysis. */
export function getDefaultDashboardViewState(): DashboardViewState {
  return {
    period: createDefaultPeriodState('30'),
  };
}

/** Load persisted Dashboard analysis date range for the active session. */
export function loadDashboardViewState(): DashboardViewState {
  const defaults = getDefaultDashboardViewState();
  const parsed = readSessionJson<Partial<DashboardViewState>>(STORAGE_KEY);
  if (!parsed) return defaults;

  return {
    period: parsePeriodFilterState(parsed.period, '30'),
  };
}

/** Persist Dashboard analysis date range in sessionStorage. */
export function saveDashboardViewState(state: DashboardViewState): void {
  writeSessionJson(STORAGE_KEY, state);
}

/** Clear saved Dashboard state on logout or unauthorized session reset. */
export function clearDashboardViewState(): void {
  removeSessionKey(STORAGE_KEY);
}
