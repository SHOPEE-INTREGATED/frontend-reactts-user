import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, ExternalLink, FileText, Printer, RefreshCw, Truck } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { QueryErrorBanner } from '@/components/ui/QueryErrorBanner';
import { api } from '@/lib/api';
import { BRAND_LOGO_QUERY_KEY } from '@/lib/brandLogo';
import { formatDateTime, formatRupiah } from '@/lib/format';
import {
  getDefaultOrdersViewState,
  loadOrdersViewState,
  parseOrderStatusFilter,
  saveOrdersViewState,
  type OrderStatusFilter,
  type OrdersViewState,
} from '@/lib/ordersViewState';
import type { Order } from '@/types/api';

const ORDER_STATUS_META: Record<
  string,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  READY_TO_SHIP: { label: 'Perlu Dikirim', tone: 'warning' },
  PROCESSED: { label: 'Diproses', tone: 'info' },
  SHIPPED: { label: 'Dikirim', tone: 'info' },
  COMPLETED: { label: 'Selesai', tone: 'success' },
  CANCELLED: { label: 'Dibatalkan', tone: 'danger' },
};

const STATUS_TABS = [
  ['ALL', 'Semua'],
  ['READY_TO_SHIP', ORDER_STATUS_META.READY_TO_SHIP.label],
  ['PROCESSED', ORDER_STATUS_META.PROCESSED.label],
  ['SHIPPED', ORDER_STATUS_META.SHIPPED.label],
  ['COMPLETED', ORDER_STATUS_META.COMPLETED.label],
  ['CANCELLED', ORDER_STATUS_META.CANCELLED.label],
] as const;

const INTERNAL_STATUS_META: Record<
  string,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  UNPROCESSED: { label: 'Belum Diproses', tone: 'neutral' },
  LABEL_PRINTED: { label: 'Sudah Cetak Resi', tone: 'info' },
  PACKED: { label: 'Sudah Dikemas', tone: 'warning' },
  HANDED_OVER: { label: 'Diserahkan ke Kurir', tone: 'success' },
  CANCELLED: { label: 'Batal', tone: 'danger' },
};

interface LabelPreviewState {
  orderSn: string;
  blobUrl: string;
  filename: string;
}

async function extractApiErrorMessage(err: unknown, fallback: string): Promise<string> {
  const responseData = (err as { response?: { data?: unknown } })?.response?.data;
  if (responseData instanceof Blob) {
    try {
      const text = await responseData.text();
      const parsed = JSON.parse(text) as { message?: string };
      if (parsed?.message) return parsed.message;
    } catch {
      return fallback;
    }
  }
  const msg = (responseData as { message?: string } | undefined)?.message;
  return msg || fallback;
}

function loadInitialOrdersViewState(): OrdersViewState {
  const saved = loadOrdersViewState();
  const urlStatus = parseOrderStatusFilter(new URLSearchParams(window.location.search).get('order_status'));
  if (!urlStatus) return saved;

  const next: OrdersViewState = {
    orderStatus: urlStatus,
    search: '',
    page: 1,
  };
  saveOrdersViewState(next);
  return next;
}

export function OrdersPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewState, setViewState] = useState<OrdersViewState>(loadInitialOrdersViewState);
  const { orderStatus, search, page } = viewState;
  const [selectedOrderSnapshot, setSelectedOrderSnapshot] = useState<Order | null>(null);

  const updateViewState = (updater: (prev: OrdersViewState) => OrdersViewState) => {
    if (searchParams.has('order_status')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('order_status');
      setSearchParams(nextParams, { replace: true });
    }
    setViewState((prev) => {
      const next = updater(prev);
      saveOrdersViewState(next);
      return next;
    });
  };
  const [labelPreview, setLabelPreview] = useState<LabelPreviewState | null>(null);
  const labelFrameRef = useRef<HTMLIFrameElement>(null);
  const printOnLoadRef = useRef(false);
  const [printStatus, setPrintStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const labelBlobUrlRef = useRef<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    return () => {
      if (labelBlobUrlRef.current) {
        URL.revokeObjectURL(labelBlobUrlRef.current);
      }
    };
  }, []);

  const closeLabelPreview = () => {
    printOnLoadRef.current = false;
    if (labelBlobUrlRef.current) {
      URL.revokeObjectURL(labelBlobUrlRef.current);
      labelBlobUrlRef.current = null;
    }
    setLabelPreview(null);
  };

  const printLabel = () => {
    const pdfWindow = labelFrameRef.current?.contentWindow;
    if (!pdfWindow) {
      setPrintStatus('unavailable');
      return;
    }
    try {
      pdfWindow.focus();
      pdfWindow.print();
    } catch {
      setPrintStatus('unavailable');
    }
  };

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['orders', orderStatus, search, page],
    queryFn: async () => {
      const res = await api.get<{
        orders: { data: Order[]; current_page: number; last_page: number; per_page: number; total: number };
        status_counts: Record<string, number>;
      }>('/api/orders', {
        params: {
          order_status: orderStatus,
          search,
          page,
        },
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
      void queryClient.invalidateQueries({ queryKey: ['analytics-strategy'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: BRAND_LOGO_QUERY_KEY });
    },
    onError: async (err: unknown) => {
      setFeedback({ type: 'err', text: await extractApiErrorMessage(err, 'Gagal sinkron order.') });
    },
  });

  const shipOrder = useMutation({
    mutationFn: async (orderId: number) => (await api.post<{ message: string }>(`/api/orders/${orderId}/ship`)).data,
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-strategy'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: BRAND_LOGO_QUERY_KEY });
    },
    onError: async (err: unknown) => {
      setFeedback({ type: 'err', text: await extractApiErrorMessage(err, 'Gagal atur pengiriman.') });
    },
  });

  const openShippingLabel = useMutation({
    mutationFn: async ({ order }: { order: Order; print?: boolean }) => {
      const res = await api.get<Blob>(`/api/orders/${order.id}/shipping-label`, {
        responseType: 'blob',
        headers: { Accept: 'application/pdf, application/json' },
      });
      return {
        orderSn: order.shopee_order_sn,
        blob: res.data,
      };
    },
    onSuccess: ({ orderSn, blob }, { print }) => {
      setFeedback(null);
      const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(pdfBlob);
      if (labelBlobUrlRef.current) {
        URL.revokeObjectURL(labelBlobUrlRef.current);
      }
      labelBlobUrlRef.current = blobUrl;
      printOnLoadRef.current = Boolean(print);
      setPrintStatus('loading');
      setLabelPreview({
        orderSn,
        blobUrl,
        filename: `resi-${orderSn}.pdf`,
      });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: async (err: unknown) => {
      setFeedback({
        type: 'err',
        text: await extractApiErrorMessage(err, 'Gagal memuat resi pengiriman.'),
      });
    },
  });

  const orders = data?.orders.data ?? [];
  const activeSelectedOrder = selectedOrderSnapshot
    ? orders.find((item) => item.id === selectedOrderSnapshot.id) ?? selectedOrderSnapshot
    : null;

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
        {error && (
          <QueryErrorBanner
            message="Gagal memuat daftar pesanan. Pastikan backend Laravel (`localhost:8000`) dan sesi login aktif."
            onRetry={() => void refetch()}
            className="mb-3"
          />
        )}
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
                const count = data?.status_counts?.[code];
                return (
                  <button
                    key={code}
                    type="button"
                    role="tab"
                    aria-selected={orderStatus === code}
                    onClick={() => {
                      updateViewState((prev) => ({
                        ...prev,
                        orderStatus: code as OrderStatusFilter,
                        page: 1,
                      }));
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
                    const nextSearch = e.target.value;
                    updateViewState((prev) => ({
                      ...prev,
                      search: nextSearch,
                      page: 1,
                    }));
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
        <CardHeader
          title="Daftar Pesanan & Pengiriman Shopee"
          subtitle="Klik nomor pesanan untuk rincian escrow dan profit per item, atau cetak resi pengiriman Shopee."
        />
        <div tabIndex={0} role="region" aria-labelledby="orders-table-caption" className="table-scroll-region">
          {isLoading ? (
            <LoadingState label="Memuat daftar pesanan..." />
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <caption id="orders-table-caption" className="visually-hidden">
                Daftar pesanan Shopee dan rincian keuangannya
              </caption>
              <thead className="border-b border-line bg-subtle text-center text-xs uppercase text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 text-center">Pesanan &amp; Item</th>
                  <th scope="col" className="px-4 py-3 text-center">Status Shopee</th>
                  <th scope="col" className="px-4 py-3 text-center">Status Gudang</th>
                  <th scope="col" className="px-4 py-3 text-center">Omzet / Escrow</th>
                  <th scope="col" className="px-4 py-3 text-center">Laba Kotor</th>
                  <th scope="col" className="px-4 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-muted">
                      <p>Tidak ada pesanan yang cocok dengan filter saat ini.</p>
                      {(orderStatus !== 'ALL' || search !== '') && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => updateViewState(() => getDefaultOrdersViewState())}
                          className="mt-3 min-h-8 px-3 py-1 text-xs"
                        >
                          Tampilkan Semua Pesanan
                        </Button>
                      )}
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const isShippingRow = shipOrder.isPending && shipOrder.variables === order.id;
                    const loadingLabel = openShippingLabel.isPending && openShippingLabel.variables.order.id === order.id;
                    const loadingPrint = loadingLabel && openShippingLabel.variables?.print === true;
                    const internalMeta = INTERNAL_STATUS_META[order.internal_fulfillment_status] ?? {
                      label: order.internal_fulfillment_status,
                      tone: 'neutral' as const,
                    };
                    const orderMeta = ORDER_STATUS_META[order.order_status] ?? {
                      label: order.order_status,
                      tone: 'info' as const,
                    };

                    return (
                      <tr key={order.id} className="hover:bg-hover">
                        <th scope="row" className="px-4 py-3 text-left font-medium text-ink">
                          <button
                            type="button"
                            onClick={() => setSelectedOrderSnapshot(order)}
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
                        <td className="px-4 py-3 text-center">
                          <Badge tone={orderMeta.tone}>{orderMeta.label}</Badge>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Badge tone={internalMeta.tone}>{internalMeta.label}</Badge>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="font-medium text-ink">{formatRupiah(order.total_amount)}</div>
                          {order.financial && (
                            <div className="text-xs text-ink-muted">
                              Escrow: {formatRupiah(order.financial.escrow_amount)}{' '}
                              {order.financial.is_estimated ? '(Est)' : '(Riil)'}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold">
                          {order.financial ? (
                            <span className={order.financial.gross_profit >= 0 ? 'text-tone-success-ink' : 'text-tone-danger-ink'}>
                              {formatRupiah(order.financial.gross_profit)}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {order.order_status === 'CANCELLED' ? (
                            <span className="text-xs text-ink-muted">-</span>
                          ) : (
                            <div className="inline-flex items-center justify-center gap-1.5">
                              {order.order_status === 'READY_TO_SHIP' && (
                                <Button
                                  variant="primary"
                                  loading={isShippingRow}
                                  disabled={isShippingRow}
                                  onClick={() => shipOrder.mutate(order.id)}
                                  className="min-h-8 px-2.5 py-1 text-xs"
                                >
                                  {!isShippingRow && <Truck className="h-3.5 w-3.5" aria-hidden="true" />}
                                  <span>Atur Kirim</span>
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                loading={loadingLabel && !loadingPrint}
                                disabled={openShippingLabel.isPending}
                                onClick={() => openShippingLabel.mutate({ order })}
                                className="min-h-8 px-2.5 py-1 text-xs"
                              >
                                {(!loadingLabel || loadingPrint) && <FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                                <span>Resi</span>
                              </Button>
                              <Button
                                variant="outline"
                                loading={loadingPrint}
                                disabled={openShippingLabel.isPending}
                                onClick={() => openShippingLabel.mutate({ order, print: true })}
                                className="min-h-8 whitespace-nowrap px-2.5 py-1 text-xs"
                              >
                                {!loadingPrint && <Printer className="h-3.5 w-3.5" aria-hidden="true" />}
                                Cetak PDF
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {data?.orders && (
          <PaginationControls
            currentPage={data.orders.current_page}
            lastPage={data.orders.last_page}
            total={data.orders.total}
            itemLabel="pesanan"
            onPageChange={(nextPage) => updateViewState((prev) => ({ ...prev, page: nextPage }))}
          />
        )}
      </Card>

      {activeSelectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Pesanan ${activeSelectedOrder.shopee_order_sn}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
        >
          <Card className="gf-modal-panel max-h-[90vh] w-full max-w-xl overflow-auto shadow-xl">
            <CardHeader
              title={`Detail Pesanan ${activeSelectedOrder.shopee_order_sn}`}
              subtitle={`Status: ${ORDER_STATUS_META[activeSelectedOrder.order_status]?.label ?? activeSelectedOrder.order_status} • Kurir: ${activeSelectedOrder.shipping_carrier || '-'}`}
              action={
                <Button variant="outline" onClick={() => setSelectedOrderSnapshot(null)} className="min-h-8 px-3 py-1 text-xs">
                  Tutup
                </Button>
              }
            />
            <CardContent className="space-y-4 text-sm">
              <div>
                <h3 className="mb-2 font-semibold text-ink">Item Terjual</h3>
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {activeSelectedOrder.items.map((item) => (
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

              {activeSelectedOrder.financial && (
                <div>
                  <h3 className="mb-2 font-semibold text-ink">
                    Rincian Escrow &amp; Profit ({activeSelectedOrder.financial.is_estimated ? 'Estimasi' : 'Realisasi Shopee'})
                  </h3>
                  <dl className="divide-y divide-line rounded-lg border border-line px-3">
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Penjualan Kotor Seller</dt>
                      <dd>{formatRupiah(activeSelectedOrder.financial.seller_gross_sales)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Komisi Marketplace</dt>
                      <dd className="text-tone-danger-ink">-{formatRupiah(activeSelectedOrder.financial.commission_fee)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Biaya Layanan Program</dt>
                      <dd className="text-tone-danger-ink">-{formatRupiah(activeSelectedOrder.financial.service_fee)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Biaya Transaksi</dt>
                      <dd className="text-tone-danger-ink">-{formatRupiah(activeSelectedOrder.financial.seller_transaction_fee)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Biaya Campaign / Tetap &amp; Voucher</dt>
                      <dd className="text-tone-danger-ink">
                        -{formatRupiah(activeSelectedOrder.financial.campaign_fee + activeSelectedOrder.financial.voucher_from_seller)}
                      </dd>
                    </div>
                    {activeSelectedOrder.financial.seller_coin_cash_back > 0 && (
                      <div className="flex justify-between py-2">
                        <dt className="text-ink-muted">Cashback Koin Penjual</dt>
                        <dd className="text-tone-danger-ink">
                          -{formatRupiah(activeSelectedOrder.financial.seller_coin_cash_back)}
                        </dd>
                      </div>
                    )}
                    {(() => {
                      const fin = activeSelectedOrder.financial;
                      const knownDeductions =
                        fin.commission_fee +
                        fin.service_fee +
                        fin.seller_transaction_fee +
                        fin.campaign_fee +
                        fin.voucher_from_seller +
                        fin.seller_coin_cash_back;
                      const otherAdjustment = Math.round(fin.implicit_total_deduction - knownDeductions);
                      if (Math.abs(otherAdjustment) < 1) return null;

                      return (
                        <div className="flex justify-between py-2">
                          <dt className="text-ink-muted">Potongan / Penyesuaian Lainnya</dt>
                          <dd className={otherAdjustment > 0 ? 'text-tone-danger-ink' : 'text-tone-success-ink'}>
                            {otherAdjustment > 0
                              ? `-${formatRupiah(otherAdjustment)}`
                              : `+${formatRupiah(Math.abs(otherAdjustment))}`}
                          </dd>
                        </div>
                      );
                    })()}
                    <div className="flex justify-between py-2 font-semibold">
                      <dt>Total Dana Escrow Masuk</dt>
                      <dd>{formatRupiah(activeSelectedOrder.financial.escrow_amount)}</dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-ink-muted">Total HPP (Snapshot Saat Order)</dt>
                      <dd>-{formatRupiah(activeSelectedOrder.financial.total_hpp)}</dd>
                    </div>
                    <div className="flex justify-between py-2.5 text-base font-bold text-tone-success-ink">
                      <dt>Laba Kotor Pesanan</dt>
                      <dd>{formatRupiah(activeSelectedOrder.financial.gross_profit)}</dd>
                    </div>
                  </dl>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {labelPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview Resi ${labelPreview.orderSn}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
        >
          <Card className="gf-modal-panel max-h-[92vh] w-full max-w-2xl overflow-hidden shadow-xl">
            <CardHeader
              title={`Resi Pengiriman — ${labelPreview.orderSn}`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={printLabel} disabled={printStatus !== 'ready'} className="min-h-8 px-3 py-1 text-xs">
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Cetak PDF
                  </Button>
                  <a
                    href={labelPreview.blobUrl}
                    download={labelPreview.filename}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line-input bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-hover"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unduh PDF</span>
                  </a>
                  <a
                    href={labelPreview.blobUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line-input bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-hover"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka Tab Baru</span>
                  </a>
                  <Button variant="outline" onClick={closeLabelPreview} className="min-h-8 px-3 py-1 text-xs">
                    Tutup
                  </Button>
                </div>
              }
            />
            <CardContent className="p-3">
              {printStatus === 'unavailable' && (
                <p role="status" className="mb-2 text-sm text-ink">
                  Pilih Buka Tab Baru untuk mencetak dari penampil PDF browser.
                </p>
              )}
              <iframe
                key={labelPreview.blobUrl}
                ref={labelFrameRef}
                onLoad={() => {
                  setPrintStatus('ready');
                  if (printOnLoadRef.current) {
                    printOnLoadRef.current = false;
                    printLabel();
                  }
                }}
                onError={() => setPrintStatus('unavailable')}
                title={`Preview PDF Resi ${labelPreview.orderSn}`}
                src={labelPreview.blobUrl}
                className="h-[72vh] w-full rounded-lg border border-line bg-white"
              />
            </CardContent>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
