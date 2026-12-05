import { formatDate } from '@/lib/format';

export type PeriodPreset = '7' | '30' | '90' | 'custom';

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

export function createDefaultPeriodState(defaultDays: '7' | '30' | '90' = '30'): PeriodFilterState {
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - (Number(defaultDays) - 1));

  return {
    preset: defaultDays,
    from: toLocalYmd(start),
    to: toLocalYmd(today),
  };
}

export function buildPeriodApiParams(state: PeriodFilterState): Record<string, string | number> {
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
  if (state.preset === 'custom') {
    return `${formatDate(state.from)} – ${formatDate(state.to)}`;
  }

  return `${state.preset} Hari Terakhir`;
}
