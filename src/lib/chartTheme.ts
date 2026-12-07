import type { TooltipComponentOption } from 'echarts';
import { formatDate } from '@/lib/format';

export interface ChartThemeTokens {
  isDark: boolean;
  textPrimary: string;
  textSecondary: string;
  gridLine: string;
  axisLine: string;
  crosshair: string;
  surfaceBg: string;
  heatmapEmpty: string;
  tooltipBg: string;
  tooltipBorder: string;
}

/** Resolve light/dark palette tokens matching src/index.css custom properties for crisp SVG charts. */
export function getChartThemeTokens(resolvedTheme: 'light' | 'dark'): ChartThemeTokens {
  const isDark = resolvedTheme === 'dark';
  return {
    isDark,
    textPrimary: isDark ? '#f1f5f9' : '#0f172a',
    textSecondary: isDark ? '#94a3b8' : '#475569',
    gridLine: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.22)',
    axisLine: isDark ? 'rgba(148, 163, 184, 0.26)' : 'rgba(100, 116, 139, 0.25)',
    crosshair: isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(100, 116, 139, 0.35)',
    surfaceBg: isDark ? '#111827' : '#ffffff',
    heatmapEmpty: isDark ? '#1e293b' : '#f1f5f9',
    tooltipBg: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.98)',
    tooltipBorder: isDark ? '#334155' : '#e2e8f0',
  };
}

/** Escape untrusted text before interpolating into HTML tooltip strings. */
export function escapeChartHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Build shared floating card tooltip styling inspired by modern MUI X charts. */
export function buildModernTooltipBase(tokens: ChartThemeTokens): Partial<TooltipComponentOption> {
  return {
    backgroundColor: tokens.tooltipBg,
    borderColor: tokens.tooltipBorder,
    borderWidth: 1,
    padding: [10, 14],
    textStyle: {
      color: tokens.textPrimary,
      fontSize: 12,
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    },
    extraCssText: tokens.isDark
      ? 'border-radius: 10px; box-shadow: 0 12px 28px -6px rgba(0, 0, 0, 0.55);'
      : 'border-radius: 10px; box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12);',
  };
}

/** Format chart Y-axis Rupiah amounts compactly (`Rp0`, `Rp250rb`, `Rp1,2jt`). */
export function formatChartCompactRupiah(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs === 0) return 'Rp0';
  if (abs >= 1_000_000) {
    const jt = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}Rp${jt}jt`;
  }
  return `${sign}Rp${Math.round(abs / 1000)}rb`;
}

/** Format sales trend buckets (`YYYY-MM-DD` or `YYYY-MM`) cleanly for X-axis labels. */
export function formatChartBucketLabel(bucket: string, granularity: 'day' | 'week' | 'month' = 'day'): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(bucket)) {
    const [, m, d] = bucket.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const short = `${Number(d)} ${months[Number(m) - 1] ?? m}`;
    return granularity === 'week' ? `Mgg ${short}` : short;
  }
  if (/^\d{4}-\d{2}$/.test(bucket)) {
    const [y, m] = bucket.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return `${months[Number(m) - 1] ?? m} ${y}`;
  }
  return bucket;
}

/** Format a bucket string cleanly for tooltips. */
export function formatChartBucketTooltip(bucket: string, granularity: 'day' | 'week' | 'month' = 'day'): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(bucket)) {
    if (granularity === 'week') {
      const start = new Date(`${bucket}T12:00:00+07:00`);
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      const endYmd = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
      return `Minggu ${formatDate(bucket)} – ${formatDate(endYmd)}`;
    }
    return formatDate(bucket);
  }
  return formatChartBucketLabel(bucket, granularity);
}
