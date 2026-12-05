import { useState } from 'react';
import type { EChartsOption } from 'echarts';
import { useQuery } from '@tanstack/react-query';
import { PeriodRangeFilter } from '@/components/filters/PeriodRangeFilter';
import { AppLayout } from '@/components/layout/AppLayout';
import { EChartBox } from '@/components/charts/EChartBox';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import {
  buildPeriodApiParams,
  createDefaultPeriodState,
  formatPeriodLabel,
  type PeriodFilterState,
} from '@/lib/period';
import type { ProductRankingRow } from '@/types/api';

const DAYS_ID = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function StrategyAnalyticsPage() {
  const [period, setPeriod] = useState<PeriodFilterState>(() => createDefaultPeriodState('30'));

  const periodLabel = formatPeriodLabel(period);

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
  });

  const quadrantOption: EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: (params) => {
        const item = Array.isArray(params) ? params[0] : params;
        const tuple = (item?.data ?? []) as [number, number, string, string];
        return `<strong>${escapeHtml(String(tuple[2] ?? ''))}</strong><br/>Terjual: ${Number(tuple[0] ?? 0)} pcs<br/>Est. Margin: ${Number(tuple[1] ?? 0)}%<br/>Strategi: ${escapeHtml(String(tuple[3] ?? ''))}`;
      },
    },
    grid: { left: 56, right: 24, top: 24, bottom: 48 },
    xAxis: { name: 'Qty Terjual', nameLocation: 'middle', nameGap: 28, type: 'value' },
    yAxis: { name: 'Margin (%)', type: 'value' },
    series: [
      {
        type: 'scatter',
        symbolSize: 18,
        data: (data?.strategy.product_quadrant ?? []).map((p) => [
          p.qty_sold_period,
          p.estimated_margin_percent,
          `${p.item_name} (${p.variant_name})`,
          p.quadrant_label ?? '',
        ]),
        itemStyle: { color: '#10b981' },
      },
    ],
  };

  const heatmapOption: EChartsOption = {
    tooltip: { position: 'top' },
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
    tooltip: { trigger: 'item' },
    legend: { bottom: 0 },
    series: [
      {
        name: 'Potongan Shopee',
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '44%'],
        data: data?.strategy.fee_breakdown ?? [],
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
          <PeriodRangeFilter value={period} onChange={setPeriod} label="Periode Analisis" />
        </div>
      }
    >
      {isLoading || !data ? (
        <LoadingState label="Memuat grafik &amp; analisis strategi penjualan..." />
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
                <EChartBox
                  option={feePieOption}
                  height={330}
                  ariaLabel="Grafik komposisi potongan komisi, layanan, transaksi, dan voucher Shopee"
                />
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
            <CardHeader title="Rekomendasi Aksi Strategi per SKU" />
            <div tabIndex={0} role="region" aria-labelledby="strategy-table-caption" className="table-scroll-region">
              <table className="w-full border-collapse text-left text-sm">
                <caption id="strategy-table-caption" className="visually-hidden">
                  Tabel rekomendasi strategi penjualan per produk
                </caption>
                <thead className="border-b border-line bg-subtle text-xs uppercase text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3">SKU / Produk</th>
                    <th scope="col" className="px-4 py-3 text-right">Terjual</th>
                    <th scope="col" className="px-4 py-3 text-right">Omzet</th>
                    <th scope="col" className="px-4 py-3 text-right">Est. Margin</th>
                    <th scope="col" className="px-4 py-3">Kategori Strategi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.strategy.product_quadrant.map((row) => (
                    <tr key={row.variant_id} className="hover:bg-hover">
                      <th scope="row" className="px-4 py-3 font-medium text-ink">
                        {row.item_name} — <span className="text-ink-muted">{row.variant_name}</span>
                      </th>
                      <td className="px-4 py-3 text-right">{row.qty_sold_period} pcs</td>
                      <td className="px-4 py-3 text-right">{formatRupiah(row.revenue_period)}</td>
                      <td className="px-4 py-3 text-right">{row.estimated_margin_percent}%</td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            row.quadrant_label?.startsWith('Star')
                              ? 'success'
                              : row.quadrant_label?.startsWith('Slow')
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {row.quadrant_label}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
