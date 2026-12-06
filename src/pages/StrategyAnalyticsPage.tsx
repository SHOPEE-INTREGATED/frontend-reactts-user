import { useState } from 'react';
import type { EChartsOption } from 'echarts';
import { useQuery } from '@tanstack/react-query';
import { PeriodRangeFilter } from '@/components/filters/PeriodRangeFilter';
import { AppLayout } from '@/components/layout/AppLayout';
import { EChartBox } from '@/components/charts/EChartBox';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { api } from '@/lib/api';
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

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function StrategyAnalyticsPage() {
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

  const { data, isLoading, isFetching } = useQuery({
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

  const quadrantOption: EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: (params) => {
        const item = Array.isArray(params) ? params[0] : params;
        const raw = item?.data as { value?: unknown[] } | unknown[] | undefined;
        const tuple = (Array.isArray(raw) ? raw : (raw?.value ?? [])) as [number, number, string, string];
        return `<strong>${escapeHtml(String(tuple[2] ?? ''))}</strong><br/>Terjual: ${Number(tuple[0] ?? 0)} pcs<br/>Est. Margin: ${Number(tuple[1] ?? 0)}%<br/>Strategi: ${escapeHtml(String(tuple[3] ?? ''))}`;
      },
    },
    grid: { left: 56, right: 28, top: 32, bottom: 48 },
    xAxis: { name: 'Qty Terjual', nameLocation: 'middle', nameGap: 28, type: 'value' },
    yAxis: { name: 'Margin (%)', type: 'value' },
    series: [
      {
        type: 'scatter',
        symbolSize: 16,
        data: allRows.map((p) => {
          const visual = resolveStrategyVisual(p.quadrant_label);
          return {
            value: [
              p.qty_sold_period,
              p.estimated_margin_percent,
              `${p.item_name} (${p.variant_name})`,
              p.quadrant_label ?? '',
            ],
            itemStyle: { color: visual.color },
          };
        }),
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { type: 'dashed', color: '#64748b', width: 1.5 },
          label: { color: '#64748b', fontSize: 11 },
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
      formatter: (params) => {
        const item = Array.isArray(params) ? params[0] : params;
        const tuple = (item?.value ?? item?.data ?? []) as [number, number, number];
        const hour = Number(tuple[0] ?? 0);
        const dayIdx = Number(tuple[1] ?? 0);
        const count = Number(tuple[2] ?? 0);
        const dayName = DAYS_ID[dayIdx] ?? '-';
        return `<strong>${escapeHtml(dayName)}, ${String(hour).padStart(2, '0')}:00 WIB</strong><br/>Jumlah Pesanan: <strong>${count} pesanan</strong>`;
      },
    },
    grid: { height: '70%', top: '8%', left: 68, right: 20 },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`),
      splitArea: { show: true },
    },
    yAxis: {
      type: 'category',
      data: DAYS_ID,
      splitArea: { show: true },
    },
    visualMap: {
      min: 0,
      max: Math.max(3, ...(data?.strategy.hourly_heatmap ?? []).map((p) => p[2])),
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      inRange: { color: ['#94a3b8', '#34d399', '#059669'] },
    },
    series: [
      {
        name: 'Jumlah Pesanan',
        type: 'heatmap',
        data: data?.strategy.hourly_heatmap ?? [],
      },
    ],
  };

  const feePieOption: EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: (params) => {
        const item = Array.isArray(params) ? params[0] : params;
        const name = escapeHtml(String(item?.name ?? ''));
        const val = Number(item?.value ?? 0);
        const pct = Number(item?.percent ?? 0);
        return `<strong>${name}</strong><br/>${formatRupiah(val)} (${pct}%)`;
      },
    },
    legend: { bottom: 0 },
    series: [
      {
        name: 'Potongan Shopee',
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '42%'],
        avoidLabelOverlap: true,
        label: { show: false },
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
