import { formatDate } from '@/lib/format';

export type PeriodPreset = 'today' | 'yesterday' | '7' | '30' | '90' | 'custom';

export interface PeriodFilterState {
  preset: PeriodPreset;
  from: string;
  to: string;
}

export function toLocalYmd(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';

  return `${year}-${month}-${day}`;
}

/** Resolve Jakarta calendar date bounds for a preset key. */
export function resolvePresetDates(preset: Exclude<PeriodPreset, 'custom'>): { from: string; to: string } {
  const today = new Date();
  if (preset === 'today') {
    const ymd = toLocalYmd(today);
    return { from: ymd, to: ymd };
  }
  if (preset === 'yesterday') {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const ymd = toLocalYmd(yesterday);
    return { from: ymd, to: ymd };
  }

  const start = new Date(today);
  start.setDate(start.getDate() - (Number(preset) - 1));
  return {
    from: toLocalYmd(start),
    to: toLocalYmd(today),
  };
}

export function createDefaultPeriodState(defaultPreset: 'today' | 'yesterday' | '7' | '30' | '90' = '30'): PeriodFilterState {
  const { from, to } = resolvePresetDates(defaultPreset);
  return {
    preset: defaultPreset,
    from,
    to,
  };
}

export function buildPeriodApiParams(state: PeriodFilterState): Record<string, string | number> {
  if (state.preset === 'today' || state.preset === 'yesterday') {
    const { from, to } = resolvePresetDates(state.preset);
    return { from, to };
  }
  if (state.preset === 'custom') {
    return {
      from: state.from,
      to: state.to,
    };
  }

  return {
    days: Number(state.preset),
  };
}

export function formatPeriodLabel(state: PeriodFilterState): string {
  if (state.preset === 'today') {
    return 'Hari Ini';
  }
  if (state.preset === 'yesterday') {
    return 'Kemarin';
  }
  if (state.preset === 'custom') {
    if (state.from && state.from === state.to) {
      return formatDate(state.from);
    }
    return `${formatDate(state.from)} – ${formatDate(state.to)}`;
  }

  return `${state.preset} Hari Terakhir`;
}

/** Compute the inclusive number of days covered by a PeriodFilterState. */
export function countPeriodDays(state: PeriodFilterState): number {
  if (state.preset === 'today' || state.preset === 'yesterday') {
    return 1;
  }
  if (state.preset !== 'custom') {
    return Number(state.preset);
  }
  if (!state.from || !state.to) {
    return 30;
  }
  const fromMs = new Date(`${state.from}T12:00:00+07:00`).getTime();
  const toMs = new Date(`${state.to}T12:00:00+07:00`).getTime();
  if (Number.isNaN(fromMs) || Number.isNaN(toMs) || toMs < fromMs) {
    return 30;
  }
  return Math.floor((toMs - fromMs) / 86_400_000) + 1;
}

/** Select clean chart bucketing granularity automatically from the active date range length. */
export function resolveAutoChartGranularity(state: PeriodFilterState): 'day' | 'week' | 'month' {
  const days = countPeriodDays(state);
  if (days <= 45) return 'day';
  if (days <= 180) return 'week';
  return 'month';
}
