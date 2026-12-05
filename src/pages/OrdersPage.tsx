import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer, RefreshCw, Truck } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { API_BASE_URL, api } from '@/lib/api';
import { formatDateTime, formatRupiah } from '@/lib/format';
import type { Order } from '@/types/api';

const STATUS_TABS = [
  ['ALL', 'Semua'],
  ['READY_TO_SHIP', 'Perlu Dikirim'],
  ['PROCESSED', 'Diproses'],
  ['SHIPPED', 'Dikirim'],
  ['COMPLETED', 'Selesai'],
  ['CANCELLED', 'Dibatalkan'],
] as const;

export function OrdersPage() {
  const queryClient = useQueryClient();
  const [orderStatus, setOrderStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['orders', orderStatus, search, page],
    queryFn: async () => {
      const res = await api.get<{
        orders: { data: Order[]; current_page: number; last_page: number; total: number };
        status_counts: Record<string, number>;
      }>('/api/orders', {
        params: { order_status: orderStatus, search, page },
      });
      return res.data;
    },
    refetchInterval: 25000,
    refetchIntervalInBackground: false,
  });

  const syncOrders = useMutation({
    mutationFn: async () => (await api.post<{ message: string }>('/api/orders/sync', { days: 15 })).data,
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal sinkron order.';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const shipOrder = useMutation({
    mutationFn: async (orderId: number) => (await api.post<{ message: string }>(`/api/orders/${orderId}/ship`)).data,
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal atur pengiriman.';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const updateInternal = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) =>
      (await api.patch(`/api/orders/${id}/internal-status`, { internal_fulfillment_status: status })).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const orders = data?.orders.data ?? [];

  return (
    <AppLayout
      title="Monitoring Pesanan & Pengiriman"
      subtitle="Pantau order masuk real-time, proses atur pengiriman, cetak resi PDF, dan cek profit riil vs estimasi per pesanan"
      actions={
        <>
          {isFetching && !isLoading && <InlineFetchingBadge label="Memuat ulang pesanan..." />}
          <Button onClick={() => syncOrders.mutate()} loading={syncOrders.isPending}>
            {!syncOrders.isPending && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            <span>Sync Order 15 Hari</span>
          </Button>
        </>
      }
    >
      <div aria-live="polite" className="mb-4">
        {feedback && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'ok'
                ? 'border-emerald-500/30 bg-tone-success-bg text-tone-success-ink'
                : 'border-rose-500/30 bg-tone-danger-bg text-tone-danger-ink'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      <Card className="mb-6">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter status pesanan">
              {STATUS_TABS.map(([code, label]) => {
                const count = code === 'ALL' ? data?.orders.total : data?.status_counts?.[code];
                return (
                  <button
                    key={code}
                    type="button"
                    role="tab"
                    aria-selected={orderStatus === code}
                    onClick={() => {
                      setOrderStatus(code);
                      setPage(1);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      orderStatus === code
                        ? 'bg-emerald-700 text-white'
                        : 'bg-subtle text-ink-muted hover:bg-hover hover:text-ink'
                    }`}
                  >
                    {label} {count !== undefined ? `(${count})` : ''}
                  </button>
                );
              })}
            </div>

            <search className="w-full max-w-xs">
              <form onSubmit={(e) => e.preventDefault()}>
                <label htmlFor="order-search" className="visually-hidden">
                  Cari Order SN, Resi, atau Pembeli
                </label>
                <input
                  id="order-search"
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari No. Pesanan / Resi..."
                  className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 py-1.5 text-sm text-ink"
                />
              </form>
            </search>
          </div>
        </CardContent>
      </Card>

      <Card>
        <div tabIndex={0} role="region" aria-labelledby="orders-table-caption" className="table-scroll-region">
          {isLoading ? (
            <LoadingState label="Memuat daftar pesanan..." />
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <caption id="orders-table-caption" className="visually-hidden">
                Daftar pesanan Shopee dan rincian keuangannya
              </caption>
              <thead className="border-b border-line bg-subtle text-xs uppercase text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Pesanan &amp; Item</th>
                  <th scope="col" className="px-4 py-3">Status Shopee</th>
                  <th scope="col" className="px-4 py-3">Status Gudang</th>
                  <th scope="col" className="px-4 py-3 text-right">Omzet / Escrow</th>
                  <th scope="col" className="px-4 py-3 text-right">Laba Kotor</th>
                  <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-hover">
                    <th scope="row" className="px-4 py-3 font-medium text-ink">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="font-semibold text-emerald-600 hover:underline"
                      >
                        {order.shopee_order_sn}
                      </button>
                      <div className="mt-0.5 text-xs font-normal text-ink-muted">
                        {formatDateTime(order.order_created_at)} • {order.shipping_carrier || 'Kurir -'}
                        {order.tracking_number ? ` • Resi: ${order.tracking_number}` : ''}
                      </div>
                      <div className="mt-1 text-xs font-normal text-ink-muted">
                        {order.items.map((i) => `${i.item_name_snapshot} (${i.quantity}x)`).join(', ')}
                      </div>
                    </th>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          order.order_status === 'COMPLETED'
                            ? 'success'
                            : order.order_status === 'CANCELLED'
                              ? 'danger'
                              : order.order_status === 'READY_TO_SHIP'
                                ? 'warning'
                                : 'info'
                        }
                      >
                        {order.order_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Status gudang ${order.shopee_order_sn}`}
                        value={order.internal_fulfillment_status}
                        onChange={(e) => updateInternal.mutate({ id: order.id, status: e.target.value })}
                        className="min-h-9 rounded-md border border-line-input bg-input px-2 text-xs text-ink"
                      >
                        <option value="UNPROCESSED">Belum Diproses</option>
                        <option value="LABEL_PRINTED">Sudah Cetak Resi</option>
                        <option value="PACKED">Sudah Dikemas</option>
                        <option value="HANDED_OVER">Diserahkan ke Kurir</option>
                        <option value="CANCELLED">Batal</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-medium text-ink">{formatRupiah(order.total_amount)}</div>
                      {order.financial && (
                        <div className="text-xs text-ink-muted">
                          Escrow: {formatRupiah(order.financial.escrow_amount)}{' '}
                          {order.financial.is_estimated ? '(Est)' : '(Riil)'}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {order.financial ? (
                        <span className={order.financial.gross_profit >= 0 ? 'text-tone-success-ink' : 'text-tone-danger-ink'}>
                          {formatRupiah(order.financial.gross_profit)}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {order.order_status === 'READY_TO_SHIP' && (
                          <Button
                            variant="primary"
                            loading={shipOrder.isPending}
                            onClick={() => shipOrder.mutate(order.id)}
                            className="min-h-8 px-2.5 py-1 text-xs"
                          >
                            {!shipOrder.isPending && <Truck className="h-3.5 w-3.5" aria-hidden="true" />}
                            <span>Atur Kirim</span>
                          </Button>
                        )}
                        <a
                          href={`${API_BASE_URL}/api/orders/${order.id}/shipping-label`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line-input bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-hover"
                        >
                          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Resi</span>
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {data && data.orders.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-ink-muted">
            <span>
              Halaman {data.orders.current_page} dari {data.orders.last_page} ({data.orders.total} pesanan)
            </span>
            <div className="flex gap-2">
              <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="min-h-8 px-3 py-1 text-xs">
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                disabled={page >= data.orders.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-8 px-3 py-1 text-xs"
              >
                Berikutnya
              </Button>
            </div>
          </div>
        )}
      </Card>

      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Pesanan ${selectedOrder.shopee_order_sn}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <Card className="max-h-[90vh] w-full max-w-xl overflow-auto">
            <CardHeader
              title={`Detail Pesanan ${selectedOrder.shopee_order_sn}`}
              subtitle={`Status: ${selectedOrder.order_status} • Kurir: ${selectedOrder.shipping_carrier || '-'}`}
              action={
                <Button variant="outline" onClick={() => setSelectedOrder(null)} className="min-h-8 px-3 py-1 text-xs">
                  Tutup
                </Button>
              }
            />
            <CardContent className="space-y-4 text-sm">
              <div>
                <h3 className="mb-2 font-semibold text-ink">Item Terjual</h3>
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {selectedOrder.items.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3 p-3">
                      <div>
                        <p className="font-medium text-ink">{item.item_name_snapshot}</p>
                        <p className="text-xs text-ink-muted">
                          {item.variant_name_snapshot} • {item.quantity} x {formatRupiah(item.selling_price)} • HPP/unit:{' '}
                          {formatRupiah(item.hpp_snapshot + item.packaging_cost_snapshot)}
                        </p>
                      </div>
                      <span className="font-semibold text-ink">{formatRupiah(item.selling_price * item.quantity)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {selectedOrder.financial && (
                <div>
                  <h3 className="mb-2 font-semibold text-ink">
                    Rincian Escrow &amp; Profit ({selectedOrder.financial.is_estimated ? 'Estimasi' : 'Realisasi Shopee'})
                  </h3>
                  <dl className="divide-y divide-line rounded-lg border border-line px-3">
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Penjualan Kotor Seller</dt>
                      <dd>{formatRupiah(selectedOrder.financial.seller_gross_sales)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Komisi Marketplace</dt>
                      <dd className="text-tone-danger-ink">-{formatRupiah(selectedOrder.financial.commission_fee)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Biaya Layanan Program</dt>
                      <dd className="text-tone-danger-ink">-{formatRupiah(selectedOrder.financial.service_fee)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Biaya Transaksi</dt>
                      <dd className="text-tone-danger-ink">-{formatRupiah(selectedOrder.financial.seller_transaction_fee)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Biaya Campaign / Tetap &amp; Voucher</dt>
                      <dd className="text-tone-danger-ink">
                        -{formatRupiah(selectedOrder.financial.campaign_fee + selectedOrder.financial.voucher_from_seller)}
                      </dd>
                    </div>
                    <div className="flex justify-between py-2 font-semibold">
                      <dt>Total Dana Escrow Masuk</dt>
                      <dd>{formatRupiah(selectedOrder.financial.escrow_amount)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Total HPP (Snapshot Saat Order)</dt>
                      <dd>-{formatRupiah(selectedOrder.financial.total_hpp)}</dd>
                    </div>
                    <div className="flex justify-between py-2.5 text-base font-bold text-tone-success-ink">
                      <dt>Laba Kotor Pesanan</dt>
                      <dd>{formatRupiah(selectedOrder.financial.gross_profit)}</dd>
                    </div>
                  </dl>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
