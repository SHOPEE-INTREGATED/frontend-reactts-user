import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw, TrendingUp } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { EChartBox } from '@/components/charts/EChartBox';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { api } from '@/lib/api';
import { formatDateTime, formatRupiah } from '@/lib/format';
import type { DashboardResponse } from '@/types/api';

export function DashboardPage() {
  const queryClient = useQueryClient();
  const [granularity, setGranularity] = useState<'day' | 'week' | 'month'>('day');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['dashboard', granularity],
    queryFn: async () => {
      const res = await api.get<DashboardResponse>('/api/dashboard', {
        params: { granularity },
      });
      return res.data;
    },
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });

  const applyDrift = useMutation({
    mutationFn: async (alertId: number) => {
      const res = await api.post<{ message: string }>(`/api/fee-drift-alerts/${alertId}/apply`);
      return res.data;
    },
    onSuccess: (res) => {
      setStatusMessage(res.message);
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['fee-configs'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-strategy'] });
    },
  });

  const dismissDrift = useMutation({
    mutationFn: async (alertId: number) => {
      const res = await api.post<{ message: string }>(`/api/fee-drift-alerts/${alertId}/dismiss`);
      return res.data;
    },
    onSuccess: (res) => {
      setStatusMessage(res.message);
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const trendOption = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['Omzet Kotor', 'Laba Kotor', 'Laba Bersih'], bottom: 0 },
    grid: { left: 56, right: 20, top: 20, bottom: 44 },
    xAxis: {
      type: 'category' as const,
      data: (data?.sales_trend ?? []).map((p) => p.bucket),
    },
    yAxis: {
      type: 'value' as const,
      axisLabel: {
        formatter: (val: number) => `Rp${Math.round(val / 1000)}rb`,
      },
    },
    series: [
      {
        name: 'Omzet Kotor',
        type: 'bar' as const,
        data: (data?.sales_trend ?? []).map((p) => p.gross_sales),
        itemStyle: { color: '#94a3b8', borderRadius: [4, 4, 0, 0] },
      },
      {
        name: 'Laba Kotor',
        type: 'line' as const,
        smooth: true,
        data: (data?.sales_trend ?? []).map((p) => p.gross_profit),
        itemStyle: { color: '#0ea5e9' },
      },
      {
        name: 'Laba Bersih',
        type: 'line' as const,
        smooth: true,
        data: (data?.sales_trend ?? []).map((p) => p.net_profit),
        itemStyle: { color: '#10b981' },
        lineStyle: { width: 3 },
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
            <Badge tone={data.shop.status === 'connected' ? 'success' : 'warning'}>
              {data.shop.status === 'connected' ? 'Terhubung Shopee Live/Sandbox' : 'Mode Demo Lokal'}
            </Badge>
          )}
          <Button variant="outline" onClick={() => void refetch()} loading={isFetching}>
            {!isFetching && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            <span>Segarkan</span>
          </Button>
        </>
      }
    >
      <div aria-live="polite" className="mb-4">
        {statusMessage && (
          <div className="rounded-lg border border-emerald-500/30 bg-tone-success-bg px-4 py-3 text-sm text-tone-success-ink">
            {statusMessage}
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-rose-500/30 bg-tone-danger-bg p-4 text-sm text-tone-danger-ink">
          Gagal memuat data dashboard. Pastikan server Laravel (`localhost:8000`) dan PostgreSQL Docker aktif.
        </div>
      )}

      {data?.pending_drift_alert && (
        <div
          role="region"
          aria-label="Peringatan perubahan potongan Shopee"
          className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-tone-warning-bg p-4 text-tone-warning-ink"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">
                Terdeteksi Perubahan Potongan Shopee Aktual ({data.pending_drift_alert.configured_rate}% &rarr;{' '}
                {data.pending_drift_alert.observed_rate}%)
              </p>
              <p className="mt-0.5 text-xs opacity-90">
                Berdasarkan {data.pending_drift_alert.sample_order_count} pesanan COMPLETED terakhir. Sinkronkan ke
                kalkulator agar rekomendasi harga jual tidak meleset.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              loading={applyDrift.isPending}
              onClick={() => applyDrift.mutate(data.pending_drift_alert!.id)}
            >
              Terapkan Tarif Aktual
            </Button>
            <Button
              variant="outline"
              loading={dismissDrift.isPending}
              onClick={() => dismissDrift.mutate(data.pending_drift_alert!.id)}
            >
              Abaikan
            </Button>
          </div>
        </div>
      )}

      {isLoading || !data ? (
        <LoadingState label="Memuat ringkasan penjualan & profit..." />
      ) : (
        <>
          <div className="mb-6 grid gap-4 md:grid-cols-3">
            {[
              { label: 'Hari Ini', kpi: data.kpi_today },
              { label: 'Minggu Ini', kpi: data.kpi_week },
              { label: 'Bulan Ini', kpi: data.kpi_month },
            ].map(({ label, kpi }) => (
              <Card key={label}>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</span>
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

          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <Link
              to="/orders"
              className="flex items-center justify-between rounded-xl border border-line bg-surface p-4 transition-colors hover:border-emerald-500"
            >
              <div>
                <p className="text-xs text-ink-muted">Perlu Segera Dikirim</p>
                <p className="text-xl font-bold text-ink">{data.kpi_month.pending_shipment_orders} Order</p>
              </div>
              <Badge tone="warning">Cek Resi</Badge>
            </Link>

            <Link
              to="/products"
              className="flex items-center justify-between rounded-xl border border-line bg-surface p-4 transition-colors hover:border-emerald-500"
            >
              <div>
                <p className="text-xs text-ink-muted">Varian Stok Menipis (&le; 15)</p>
                <p className="text-xl font-bold text-ink">{data.alerts.low_stock_count} SKU</p>
              </div>
              <Badge tone={data.alerts.low_stock_count > 0 ? 'warning' : 'success'}>Stok</Badge>
            </Link>
          </div>

          <Card>
            <CardHeader
              title="Tren Penjualan & Keuntungan"
              subtitle="Perbandingan Omzet Kotor, Laba Kotor (sesudah escrow & HPP), dan Laba Bersih"
              action={
                <div role="group" aria-label="Rentang agregasi grafik" className="flex rounded-lg border border-line-input p-0.5">
                  {(
                    [
                      ['day', 'Harian'],
                      ['week', 'Mingguan'],
                      ['month', 'Bulanan'],
                    ] as const
                  ).map(([val, text]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setGranularity(val)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        granularity === val
                          ? 'bg-emerald-700 text-white'
                          : 'text-ink-muted hover:bg-hover hover:text-ink'
                      }`}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              }
            />
            <CardContent>
              <EChartBox
                option={trendOption}
                height={340}
                ariaLabel="Grafik tren omzet kotor, laba kotor, dan laba bersih"
              />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Total Pencairan Escrow Periode: <strong className="text-ink">{formatRupiah(data.period_summary.escrow_total)}</strong> • Total HPP:{' '}
                  <strong className="text-ink">{formatRupiah(data.period_summary.total_hpp)}</strong>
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
