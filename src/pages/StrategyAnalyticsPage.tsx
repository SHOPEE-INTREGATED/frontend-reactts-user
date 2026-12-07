import { useState } from 'react';
import type { EChartsOption } from 'echarts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PeriodRangeFilter } from '@/components/filters/PeriodRangeFilter';
import { AppLayout } from '@/components/layout/AppLayout';
import { EChartBox } from '@/components/charts/EChartBox';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { QueryErrorBanner } from '@/components/ui/QueryErrorBanner';
import { useTheme } from '@/context/useTheme';
import { api } from '@/lib/api';
import {
  buildModernTooltipBase,
  escapeChartHtml,
  getChartThemeTokens,
} from '@/lib/chartTheme';
import { formatRupiah } from '@/lib/format';
import { buildPeriodApiParams, formatPeriodLabel } from '@/lib/period';
import { loadStrategyViewState, saveStrategyViewState, type StrategyViewState } from '@/lib/strategyViewState';
import type { ProductRankingRow } from '@/types/api';

const DAYS_ID = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const STRATEGY_PAGE_SIZE = 10;

interface StrategyVisualMeta {
  color: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

function resolveStrategyVisual(label?: string): StrategyVisualMeta {
  if (label?.startsWith('Star')) {
    return { color: '#10b981', tone: 'success' };
  }
  if (label?.startsWith('Potensial')) {
    return { color: '#0ea5e9', tone: 'info' };
  }
  if (label?.startsWith('Slow')) {
    return { color: '#f43f5e', tone: 'danger' };
  }
  return { color: '#f59e0b', tone: 'warning' };
}

export function StrategyAnalyticsPage() {
  const { resolvedTheme } = useTheme();
  const [viewState, setViewState] = useState<StrategyViewState>(loadStrategyViewState);
  const { period, page } = viewState;
  const periodLabel = formatPeriodLabel(period);

  const updateViewState = (updater: (prev: StrategyViewState) => StrategyViewState) => {
    setViewState((prev) => {
      const next = updater(prev);
      saveStrategyViewState(next);
      return next;
    });
  };

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['analytics-strategy', period],
    queryFn: async () =>
      (
        await api.get<{
          period_days: number;
          strategy: {
            quadrant_thresholds: { avg_qty: number; avg_margin_percent: number };
            product_quadrant: ProductRankingRow[];
            hourly_heatmap: [number, number, number][];
            fee_breakdown: { name: string; value: number }[];
          };
        }>('/api/analytics/strategy', { params: buildPeriodApiParams(period) })
      ).data,
    placeholderData: keepPreviousData,
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });

  const avgQty = data?.strategy.quadrant_thresholds.avg_qty ?? 0;
  const avgMargin = data?.strategy.quadrant_thresholds.avg_margin_percent ?? 0;
  const allRows = data?.strategy.product_quadrant ?? [];
  const totalRows = allRows.length;
  const lastPage = Math.max(1, Math.ceil(totalRows / STRATEGY_PAGE_SIZE));
  const safePage = Math.min(page, lastPage);
  const pagedRows = allRows.slice((safePage - 1) * STRATEGY_PAGE_SIZE, safePage * STRATEGY_PAGE_SIZE);

  const feeBreakdown = data?.strategy.fee_breakdown ?? [];
  const totalFeeBreakdown = feeBreakdown.reduce((sum, item) => sum + Number(item.value ?? 0), 0);
  const tokens = getChartThemeTokens(resolvedTheme);

  const quadrantOption: EChartsOption = {
    tooltip: {
      trigger: 'item',
      ...buildModernTooltipBase(tokens),
      formatter: (params) => {
        const item = Array.isArray(params) ? params[0] : params;
        const raw = item?.data as { value?: unknown[] } | unknown[] | undefined;
        const tuple = (Array.isArray(raw) ? raw : (raw?.value ?? [])) as [number, number, string, string];
        return `<div style="min-width:190px;">
          <div style="font-weight:600;color:${tokens.textPrimary};margin-bottom:4px;">${escapeChartHtml(String(tuple[2] ?? ''))}</div>
          <div style="color:${tokens.textSecondary};">Terjual: <strong style="color:${tokens.textPrimary};">${Number(tuple[0] ?? 0)} pcs</strong></div>
          <div style="color:${tokens.textSecondary};">Est. Margin: <strong style="color:${tokens.textPrimary};">${Number(tuple[1] ?? 0)}%</strong></div>
          <div style="margin-top:4px;font-size:11px;color:#10b981;font-weight:600;">${escapeChartHtml(String(tuple[3] ?? ''))}</div>
        </div>`;
      },
    },
    grid: { left: 56, right: 28, top: 32, bottom: 50 },
    xAxis: {
      name: 'Qty Terjual',
      nameLocation: 'middle',
      nameGap: 28,
      nameTextStyle: { color: tokens.textSecondary, fontSize: 11 },
      type: 'value',
      axisLine: { lineStyle: { color: tokens.axisLine } },
      splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
      axisLabel: { color: tokens.textSecondary, fontSize: 11 },
    },
    yAxis: {
      name: 'Margin (%)',
      nameTextStyle: { color: tokens.textSecondary, fontSize: 11 },
      type: 'value',
      axisLine: { show: false },
      splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
      axisLabel: { color: tokens.textSecondary, fontSize: 11 },
    },
    series: [
      {
        type: 'scatter',
        symbolSize: 15,
        emphasis: {
          scale: 1.4,
          focus: 'self',
        },
        data: allRows.map((p) => {
          const visual = resolveStrategyVisual(p.quadrant_label);
          return {
            value: [
              p.qty_sold_period,
              p.estimated_margin_percent,
              `${p.item_name} (${p.variant_name})`,
              p.quadrant_label ?? '',
            ],
            itemStyle: {
              color: visual.color,
              opacity: 0.9,
              borderColor: tokens.surfaceBg,
              borderWidth: 1.5,
            },
          };
        }),
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { type: 'dashed', color: tokens.crosshair, width: 1.5 },
          label: { color: tokens.textSecondary, fontSize: 11 },
          data: [
            { xAxis: avgQty, label: { formatter: `Rata-rata Qty: ${avgQty}` } },
            { yAxis: avgMargin, label: { formatter: `Rata-rata Margin: ${avgMargin}%` } },
          ],
        },
      },
    ],
  };

  const heatmapOption: EChartsOption = {
    tooltip: {
      position: 'top',
      ...buildModernTooltipBase(tokens),
      formatter: (params) => {
        const item = Array.isArray(params) ? params[0] : params;
        const tuple = (item?.value ?? item?.data ?? []) as [number, number, number];
        const hour = Number(tuple[0] ?? 0);
        const dayIdx = Number(tuple[1] ?? 0);
        const count = Number(tuple[2] ?? 0);
        const dayName = DAYS_ID[dayIdx] ?? '-';
        return `<div>
          <div style="font-weight:600;color:${tokens.textPrimary};margin-bottom:2px;">${escapeChartHtml(dayName)}, ${String(hour).padStart(2, '0')}:00 WIB</div>
          <div style="color:${tokens.textSecondary};">Jumlah Pesanan: <strong style="color:#10b981;">${count} pesanan</strong></div>
        </div>`;
      },
    },
    grid: { height: '68%', top: '8%', left: 68, right: 20 },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: tokens.textSecondary, fontSize: 11 },
    },
    yAxis: {
      type: 'category',
      data: DAYS_ID,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: tokens.textSecondary, fontSize: 11 },
    },
    visualMap: {
      min: 0,
      max: Math.max(3, ...(data?.strategy.hourly_heatmap ?? []).map((p) => p[2])),
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      textStyle: { color: tokens.textSecondary, fontSize: 11 },
      inRange: { color: [tokens.heatmapEmpty, '#6ee7b7', '#10b981', '#047857'] },
    },
    series: [
      {
        name: 'Jumlah Pesanan',
        type: 'heatmap',
        data: data?.strategy.hourly_heatmap ?? [],
        itemStyle: {
          borderRadius: 4,
          borderColor: tokens.surfaceBg,
          borderWidth: 2,
        },
        emphasis: {
          itemStyle: {
            borderColor: tokens.textPrimary,
            borderWidth: 2,
          },
        },
      },
    ],
  };

  const feePieOption: EChartsOption = {
    tooltip: {
      trigger: 'item',
      ...buildModernTooltipBase(tokens),
      formatter: (params) => {
        const item = Array.isArray(params) ? params[0] : params;
        const name = escapeChartHtml(String(item?.name ?? ''));
        const val = Number(item?.value ?? 0);
        const pct = Number(item?.percent ?? 0);
        return `<div>
          <div style="font-weight:600;color:${tokens.textPrimary};margin-bottom:2px;">${name}</div>
          <div style="color:${tokens.textSecondary};"><strong style="color:${tokens.textPrimary};">${escapeChartHtml(formatRupiah(val))}</strong> (${pct}%)</div>
        </div>`;
      },
    },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: tokens.textSecondary, fontSize: 11 },
    },
    color: ['#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6'],
    series: [
      {
        name: 'Potongan Shopee',
        type: 'pie',
        radius: ['46%', '72%'],
        center: ['50%', '42%'],
        avoidLabelOverlap: true,
        label: { show: false },
        itemStyle: {
          borderRadius: 6,
          borderColor: tokens.surfaceBg,
          borderWidth: 3,
        },
        emphasis: {
          scale: true,
          scaleSize: 6,
        },
        data: feeBreakdown.filter((item) => item.value > 0),
      },
    ],
  };

  return (
    <AppLayout
      title="Grafik Strategi Penjualan"
      subtitle="Kuadran profitabilitas produk, jam ramai pesanan, dan komposisi potongan marketplace"
      actions={
        <div className="flex flex-wrap items-end gap-2.5">
          {isFetching && !isLoading && <InlineFetchingBadge label="Menghitung strategi..." />}
          <PeriodRangeFilter
            value={period}
            onChange={(nextPeriod) => {
              updateViewState(() => ({ period: nextPeriod, page: 1 }));
            }}
            label="Periode Analisis"
          />
        </div>
      }
    >
      {error && (
        <QueryErrorBanner
          message="Gagal memuat data grafik strategi penjualan. Pastikan backend Laravel (`localhost:8000`) dan sesi login aktif."
          onRetry={() => void refetch()}
        />
      )}
      {isLoading || !data ? (
        <LoadingState label="Memuat grafik & analisis strategi penjualan..." />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader
                title="Matriks Kuadran Produk (Volume vs Margin %)"
                subtitle={`Ambang rata-rata: ${data.strategy.quadrant_thresholds.avg_qty} pcs terjual & ${data.strategy.quadrant_thresholds.avg_margin_percent}% margin`}
              />
              <CardContent>
                <EChartBox
                  option={quadrantOption}
                  height={330}
                  ariaLabel="Grafik kuadran volume penjualan terhadap margin profit produk"
                />
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader title="Komposisi Potongan Biaya Shopee" subtitle={`Total potongan periode ${periodLabel}`} />
              <CardContent>
                {totalFeeBreakdown <= 0 ? (
                  <div className="flex h-[330px] items-center justify-center text-center text-sm text-ink-muted">
                    Belum ada potongan biaya Shopee tercatat pada periode {periodLabel}.
                  </div>
                ) : (
                  <EChartBox
                    option={feePieOption}
                    height={330}
                    ariaLabel="Grafik komposisi potongan komisi, layanan, transaksi, dan voucher Shopee"
                  />
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Heatmap Jam & Hari Ramai Order (WIB)"
              subtitle="Gunakan jam terpadat untuk menjadwalkan Flash Sale toko, Broadcast Chat, atau menaikkan bid iklan"
            />
            <CardContent>
              <EChartBox
                option={heatmapOption}
                height={320}
                ariaLabel="Heatmap intensitas pesanan berdasarkan hari dan jam"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Rekomendasi Aksi Strategi per SKU"
              subtitle={`Menampilkan maksimal ${STRATEGY_PAGE_SIZE} SKU per halaman berdasarkan performa periode ${periodLabel}`}
            />
            <div tabIndex={0} role="region" aria-labelledby="strategy-table-caption" className="table-scroll-region">
              <table className="w-full border-collapse text-left text-sm">
                <caption id="strategy-table-caption" className="visually-hidden">
                  Tabel rekomendasi strategi penjualan per produk
                </caption>
                <thead className="border-b border-line bg-subtle text-center text-xs uppercase text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-center">SKU / Produk</th>
                    <th scope="col" className="px-4 py-3 text-center">Terjual</th>
                    <th scope="col" className="px-4 py-3 text-center">Omzet</th>
                    <th scope="col" className="px-4 py-3 text-center">Est. Margin</th>
                    <th scope="col" className="px-4 py-3 text-center">Kategori Strategi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pagedRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-muted">
                        Belum ada data strategi penjualan produk pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((row) => {
                      const visual = resolveStrategyVisual(row.quadrant_label);
                      return (
                        <tr key={row.variant_id} className="hover:bg-hover">
                          <th scope="row" className="px-4 py-3 text-left font-medium text-ink">
                            <div>{row.item_name}</div>
                            <div className="mt-0.5 text-xs font-normal text-ink-muted">
                              {row.variant_name} • SKU: <code>{row.sku || '-'}</code>
                            </div>
                          </th>
                          <td className="px-4 py-3 text-center">{row.qty_sold_period} pcs</td>
                          <td className="px-4 py-3 text-center">{formatRupiah(row.revenue_period)}</td>
                          <td className="px-4 py-3 text-center">{row.estimated_margin_percent}%</td>
                          <td className="px-4 py-3 text-center">
                            <Badge tone={visual.tone}>{row.quadrant_label}</Badge>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <PaginationControls
              currentPage={safePage}
              lastPage={lastPage}
              total={totalRows}
              itemLabel="SKU"
              onPageChange={(nextPage) => updateViewState((prev) => ({ ...prev, page: nextPage }))}
            />
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
