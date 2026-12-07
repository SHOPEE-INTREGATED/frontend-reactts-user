import { useState } from 'react';
import * as echarts from 'echarts';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowUpRight, RefreshCw, TrendingUp } from 'lucide-react';
import { EChartBox } from '@/components/charts/EChartBox';
import { PeriodRangeFilter } from '@/components/filters/PeriodRangeFilter';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { QueryErrorBanner } from '@/components/ui/QueryErrorBanner';
import { useTheme } from '@/context/useTheme';
import { api } from '@/lib/api';
import {
  buildModernTooltipBase,
  escapeChartHtml,
  formatChartBucketLabel,
  formatChartBucketTooltip,
  formatChartCompactRupiah,
  getChartThemeTokens,
} from '@/lib/chartTheme';
import {
  loadDashboardViewState,
  saveDashboardViewState,
  type DashboardViewState,
} from '@/lib/dashboardViewState';
import {
  formatDate,
  formatDateTime,
  formatMonthKpiSubtitle,
  formatRupiah,
  formatWeekdayDate,
  formatWeekKpiSubtitle,
} from '@/lib/format';
import { buildPeriodApiParams, formatPeriodLabel, resolveAutoChartGranularity } from '@/lib/period';
import type { DashboardResponse } from '@/types/api';

function formatResolvedRangeLabel(
  periodMeta: DashboardResponse['period'] | undefined,
  fallback: string,
): string {
  if (!periodMeta) return fallback;
  if (periodMeta.from === periodMeta.to) {
    return formatDate(periodMeta.from);
  }
  return `${formatDate(periodMeta.from)} – ${formatDate(periodMeta.to)} (${periodMeta.days} hari)`;
}

export function DashboardPage() {
  const { resolvedTheme } = useTheme();
  const [viewState, setViewState] = useState<DashboardViewState>(loadDashboardViewState);
  const { period } = viewState;
  const granularity = resolveAutoChartGranularity(period);
  const fallbackPeriodLabel = formatPeriodLabel(period);

  const updateViewState = (updater: (prev: DashboardViewState) => DashboardViewState) => {
    setViewState((prev) => {
      const next = updater(prev);
      saveDashboardViewState(next);
      return next;
    });
  };

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['dashboard', granularity, period],
    queryFn: async () => {
      const res = await api.get<DashboardResponse>('/api/dashboard', {
        params: {
          granularity,
          ...buildPeriodApiParams(period),
        },
      });
      return res.data;
    },
    placeholderData: keepPreviousData,
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });

  const tokens = getChartThemeTokens(resolvedTheme);
  const trendPoints = data?.sales_trend ?? [];
  const activePeriodLabel = formatResolvedRangeLabel(data?.period, fallbackPeriodLabel);

  const trendOption: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      ...buildModernTooltipBase(tokens),
      axisPointer: {
        type: 'line',
        lineStyle: { color: tokens.crosshair, type: 'dashed', width: 1 },
      },
      formatter: (params) => {
        const list = Array.isArray(params) ? params : [params];
        const idx = Number((list[0] as { dataIndex?: number })?.dataIndex ?? 0);
        const point = trendPoints[idx];
        const header = point
          ? formatChartBucketTooltip(point.bucket, granularity)
          : String((list[0] as { axisValueLabel?: string })?.axisValueLabel ?? '');

        const rowsHtml = list
          .map((item) => {
            const name = escapeChartHtml(String(item.seriesName ?? ''));
            const color = String(item.color ?? '#10b981');
            const val = Number(item.value ?? 0);
            return `<div style="display:flex;align-items:center;justify-content:space-between;gap:18px;margin-top:4px;">
              <span style="display:inline-flex;align-items:center;gap:6px;color:${tokens.textSecondary};">
                <span style="width:8px;height:8px;border-radius:9999px;background:${escapeChartHtml(color)};display:inline-block;"></span>
                ${name}
              </span>
              <strong style="color:${tokens.textPrimary};">${escapeChartHtml(formatRupiah(val))}</strong>
            </div>`;
          })
          .join('');

        const marginHtml =
          point && point.gross_sales > 0
            ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid ${tokens.tooltipBorder};display:flex;justify-content:space-between;font-size:11px;color:${tokens.textSecondary};">
                <span>Margin Bersih (${point.orders_count} order)</span>
                <strong style="color:${point.net_profit >= 0 ? '#10b981' : '#f43f5e'};">${((point.net_profit / point.gross_sales) * 100).toFixed(1)}%</strong>
              </div>`
            : '';

        return `<div style="min-width:210px;">
          <div style="font-weight:600;margin-bottom:4px;color:${tokens.textPrimary};">${escapeChartHtml(header)}</div>
          ${rowsHtml}
          ${marginHtml}
        </div>`;
      },
    },
    legend: {
      data: ['Omzet Kotor', 'Laba Kotor', 'Laba Bersih'],
      bottom: 0,
      icon: 'circle',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 18,
      textStyle: { color: tokens.textSecondary, fontSize: 12 },
    },
    grid: { left: 64, right: 20, top: 20, bottom: 52 },
    xAxis: {
      type: 'category',
      data: trendPoints.map((p) => p.bucket),
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisTick: { show: false },
      axisLabel: {
        color: tokens.textSecondary,
        fontSize: 11,
        formatter: (value: string) => formatChartBucketLabel(value, granularity),
      },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
      axisLabel: {
        color: tokens.textSecondary,
        fontSize: 11,
        formatter: (val: number) => formatChartCompactRupiah(val),
      },
    },
    series: [
      {
        name: 'Omzet Kotor',
        type: 'bar',
        barMaxWidth: 28,
        data: trendPoints.map((p) => p.gross_sales),
        itemStyle: {
          color: tokens.isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(148, 163, 184, 0.55)',
          borderRadius: [5, 5, 0, 0],
        },
        emphasis: {
          focus: 'series',
          itemStyle: {
            color: tokens.isDark ? 'rgba(148, 163, 184, 0.65)' : 'rgba(100, 116, 139, 0.78)',
          },
        },
        animationDelay: (idx: number) => Math.min(idx * 14, 240),
      },
      {
        name: 'Laba Kotor',
        type: 'line',
        smooth: 0.32,
        symbol: 'circle',
        symbolSize: 6,
        showSymbol: trendPoints.length <= 14,
        data: trendPoints.map((p) => p.gross_profit),
        itemStyle: { color: '#0ea5e9', borderColor: tokens.surfaceBg, borderWidth: 1.5 },
        lineStyle: { width: 2.5, color: '#0ea5e9' },
        emphasis: { focus: 'series', scale: 1.35 },
      },
      {
        name: 'Laba Bersih',
        type: 'line',
        smooth: 0.32,
        symbol: 'circle',
        symbolSize: 7,
        showSymbol: trendPoints.length <= 14,
        data: trendPoints.map((p) => p.net_profit),
        itemStyle: { color: '#10b981', borderColor: tokens.surfaceBg, borderWidth: 2 },
        lineStyle: { width: 3, color: '#10b981' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: tokens.isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.22)' },
            { offset: 1, color: 'rgba(16, 185, 129, 0.0)' },
          ]),
        },
        emphasis: { focus: 'series', scale: 1.4 },
      },
    ],
  };

  return (
    <AppLayout
      title="Ringkasan Toko & Profit"
      subtitle={
        data
          ? `${data.shop.shop_name} • Update terakhir: ${formatDateTime(data.shop.last_synced_at)}`
          : 'Memuat data toko Shopee...'
      }
      actions={
        <>
          {isFetching && !isLoading && <InlineFetchingBadge label="Menyegarkan data..." />}
          {data && (
            <Badge
              tone={
                data.shop.status === 'connected'
                  ? 'success'
                  : data.shop.status === 'disconnected'
                    ? 'danger'
                    : 'warning'
              }
            >
              {data.shop.status === 'connected' && (
                <span className="h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" aria-hidden="true" />
              )}
              {data.shop.status === 'connected'
                ? 'Terhubung Shopee Live/Sandbox'
                : data.shop.status === 'disconnected'
                  ? 'Terputus (Otorisasi Ulang)'
                  : 'Mode Demo Lokal'}
            </Badge>
          )}
          <Button variant="outline" onClick={() => void refetch()} loading={isFetching}>
            {!isFetching && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            <span>Segarkan</span>
          </Button>
        </>
      }
    >
      {error && (
        <QueryErrorBanner
          message="Gagal memuat data dashboard. Pastikan server Laravel (`localhost:8000`) dan PostgreSQL Docker aktif."
          onRetry={() => void refetch()}
          className="mb-6"
        />
      )}

      {isLoading || !data ? (
        <LoadingState label="Memuat ringkasan penjualan & profit..." />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <Link
              to="/orders?order_status=READY_TO_SHIP"
              className="group flex items-center justify-between rounded-xl border border-line bg-surface p-4 shadow-sm transition-all duration-200 hover:border-emerald-500/70 hover:shadow-md motion-safe:hover:-translate-y-0.5"
            >
              <div>
                <p className="text-xs text-ink-muted">Perlu Segera Dikirim</p>
                <p className="text-xl font-bold text-ink">{data.alerts.ready_to_ship_count} Order</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {data.alerts.processed_orders_count > 0
                    ? `${data.alerts.processed_orders_count} pesanan sedang diproses (tab Diproses)`
                    : 'Sinkron dengan tab Perlu Dikirim di Order & Resi'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={data.alerts.ready_to_ship_count > 0 ? 'warning' : 'success'}>Perlu Dikirim</Badge>
                <ArrowUpRight
                  className="h-4 w-4 text-ink-muted transition-transform duration-200 group-hover:text-emerald-600 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>

            <Link
              to="/products?stock_status=LOW_STOCK"
              className="group flex items-center justify-between rounded-xl border border-line bg-surface p-4 shadow-sm transition-all duration-200 hover:border-emerald-500/70 hover:shadow-md motion-safe:hover:-translate-y-0.5"
            >
              <div>
                <p className="text-xs text-ink-muted">Varian Stok Menipis (1–{data.alerts.low_stock_threshold})</p>
                <p className="text-xl font-bold text-ink">{data.alerts.low_stock_count} SKU</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {data.alerts.out_of_stock_count > 0
                    ? `${data.alerts.out_of_stock_count} SKU stok habis (0)`
                    : `Semua SKU aktif di atas ${data.alerts.low_stock_threshold} unit`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  tone={
                    data.alerts.low_stock_count > 0
                      ? 'warning'
                      : data.alerts.out_of_stock_count > 0
                        ? 'danger'
                        : 'success'
                  }
                >
                  Stok
                </Badge>
                <ArrowUpRight
                  className="h-4 w-4 text-ink-muted transition-transform duration-200 group-hover:text-emerald-600 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          </div>

          <div className="mb-6 grid gap-4 md:grid-cols-3">
            {[
              {
                label: 'Hari Ini',
                dateMeta: formatWeekdayDate(data.kpi_today.period.to),
                kpi: data.kpi_today,
              },
              {
                label: 'Minggu Ini',
                dateMeta: formatWeekKpiSubtitle(data.kpi_week.period.from, data.kpi_week.period.to),
                kpi: data.kpi_week,
              },
              {
                label: 'Bulan Ini',
                dateMeta: formatMonthKpiSubtitle(data.kpi_month.period.to),
                kpi: data.kpi_month,
              },
            ].map(({ label, dateMeta, kpi }) => (
              <Card key={label} className="hover:border-line-input">
                <CardContent>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="block text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</span>
                      <span className="mt-0.5 block text-xs font-medium text-ink-muted">{dateMeta}</span>
                    </div>
                    <Badge tone={kpi.net_profit >= 0 ? 'success' : 'danger'}>
                      Margin {kpi.net_margin_percent}%
                    </Badge>
                  </div>
                  <p className="mt-2 text-2xl font-bold text-ink">{formatRupiah(kpi.net_profit)}</p>
                  <p className="text-xs text-ink-muted">Laba Bersih (sesudah HPP, fee &amp; biaya)</p>
                  <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
                    <div>
                      <dt className="text-ink-muted">Omzet Kotor</dt>
                      <dd className="font-semibold text-ink">{formatRupiah(kpi.gross_sales)}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Pesanan Valid</dt>
                      <dd className="font-semibold text-ink">{kpi.total_orders} order</dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Potongan Shopee</dt>
                      <dd className="font-semibold text-tone-danger-ink">
                        -{formatRupiah(kpi.total_shopee_deductions)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Biaya &amp; Iklan</dt>
                      <dd className="font-semibold text-tone-warning-ink">
                        -{formatRupiah(kpi.operational_expenses)}
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader
              title="Analisis Margin & Tren Penjualan"
              subtitle={`Periode aktif: ${activePeriodLabel} • Tampilan ${granularity === 'day' ? 'Per Hari' : granularity === 'week' ? 'Per Minggu' : 'Per Bulan'}`}
              action={
                <PeriodRangeFilter
                  value={period}
                  onChange={(nextPeriod) => {
                    updateViewState((prev) => ({ ...prev, period: nextPeriod }));
                  }}
                  label="Rentang Tanggal"
                />
              }
            />
            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-line bg-subtle p-3.5 transition-colors duration-150 hover:border-emerald-500/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink-muted">Laba Bersih Periode</span>
                    <Badge tone={data.period_summary.net_profit >= 0 ? 'success' : 'danger'}>
                      Margin {data.period_summary.net_margin_percent}%
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xl font-bold text-ink">{formatRupiah(data.period_summary.net_profit)}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">Sesudah HPP, potongan &amp; biaya</p>
                </div>

                <div className="rounded-xl border border-line bg-subtle p-3.5 transition-colors duration-150 hover:border-emerald-500/40">
                  <span className="text-xs font-medium text-ink-muted">Omzet Kotor Periode</span>
                  <p className="mt-1.5 text-xl font-bold text-ink">{formatRupiah(data.period_summary.gross_sales)}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {data.period_summary.total_orders} order valid ({data.period_summary.completed_orders} selesai)
                  </p>
                </div>

                <div className="rounded-xl border border-line bg-subtle p-3.5 transition-colors duration-150 hover:border-emerald-500/40">
                  <span className="text-xs font-medium text-ink-muted">Dana Escrow &amp; Modal HPP</span>
                  <p className="mt-1.5 text-xl font-bold text-ink">{formatRupiah(data.period_summary.escrow_total)}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    Total HPP: <strong className="text-ink">-{formatRupiah(data.period_summary.total_hpp)}</strong>
                  </p>
                </div>

                <div className="rounded-xl border border-line bg-subtle p-3.5 transition-colors duration-150 hover:border-emerald-500/40">
                  <span className="text-xs font-medium text-ink-muted">Potongan &amp; Biaya Operasional</span>
                  <p className="mt-1.5 text-xl font-bold text-tone-danger-ink">
                    -{formatRupiah(data.period_summary.total_shopee_deductions)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    Biaya &amp; Iklan:{' '}
                    <strong className="text-tone-warning-ink">
                      -{formatRupiah(data.period_summary.operational_expenses)}
                    </strong>
                  </p>
                </div>
              </div>

              {trendPoints.length === 0 ? (
                <div className="flex h-[320px] items-center justify-center rounded-xl border border-dashed border-line px-4 text-center text-sm text-ink-muted">
                  Belum ada pesanan tercatat pada periode {activePeriodLabel}. Pilih rentang tanggal atau preset periode lain di atas.
                </div>
              ) : (
                <EChartBox
                  option={trendOption}
                  height={350}
                  ariaLabel="Grafik tren omzet kotor, laba kotor, dan laba bersih"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Menampilkan tren dan margin realisasi untuk periode <strong className="text-ink">{activePeriodLabel}</strong>
                </span>
                <Link to="/analytics" className="font-semibold text-emerald-600 hover:underline">
                  Buka Grafik Strategi Penjualan &rarr;
                </Link>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </AppLayout>
  );
}
