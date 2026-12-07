import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { PeriodRangeFilter } from '@/components/filters/PeriodRangeFilter';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { ConfirmActionModal } from '@/components/ui/ConfirmActionModal';
import { InlineNumberEditor } from '@/components/ui/InlineNumberEditor';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { QueryErrorBanner } from '@/components/ui/QueryErrorBanner';
import { api } from '@/lib/api';
import { BRAND_LOGO_QUERY_KEY } from '@/lib/brandLogo';
import { formatDate, formatRupiah } from '@/lib/format';
import { buildPeriodApiParams, formatPeriodLabel } from '@/lib/period';
import { getProductStatusMeta, getProductStockAlertMeta } from '@/lib/productStatus';
import {
  getDefaultProductsViewState,
  loadProductsViewState,
  saveProductsViewState,
  type ProductSortOrder,
  type ProductStatusFilter,
  type ProductStockFilter,
  type ProductsViewState,
} from '@/lib/productsViewState';
import { parseProductStatusFilter, parseProductStockFilter } from '@/lib/sessionStorage';
import type { PaginatedResponse, ProductRankingRow } from '@/types/api';

interface ProductsResponse {
  items: PaginatedResponse<ProductRankingRow>;
  status_counts?: {
    ALL: number;
    NORMAL: number;
    UNLIST: number;
  };
  stock_counts?: {
    ALL: number;
    LOW_STOCK: number;
    OUT_OF_STOCK: number;
    AVAILABLE: number;
  };
  low_stock_threshold?: number;
  period_days: number;
}

type EditableField = 'editingPrices' | 'editingStocks';

type PendingProductSave = {
  type: 'price' | 'stock';
  variantId: number;
  label: string;
  value: number;
};

function omitNumericKey(map: Record<number, string>, key: number): Record<number, string> {
  if (!(key in map)) return map;
  const { [key]: _removed, ...rest } = map;
  void _removed;
  return rest;
}

function loadInitialProductsViewState(): ProductsViewState {
  const saved = loadProductsViewState();
  const urlParams = new URLSearchParams(window.location.search);
  const hasStockParam = urlParams.has('stock_status');
  const hasStatusParam = urlParams.has('status');
  if (!hasStockParam && !hasStatusParam) return saved;

  const next: ProductsViewState = {
    ...saved,
    search: '',
    statusFilter: hasStatusParam ? parseProductStatusFilter(urlParams.get('status'), 'ALL') : 'ALL',
    stockStatus: hasStockParam ? parseProductStockFilter(urlParams.get('stock_status'), 'ALL') : 'ALL',
    page: 1,
  };
  saveProductsViewState(next);
  return next;
}

export function ProductsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewState, setViewState] = useState<ProductsViewState>(loadInitialProductsViewState);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pendingSave, setPendingSave] = useState<PendingProductSave | null>(null);

  const { search, statusFilter, stockStatus, sort, period, page, editingPrices, editingStocks } = viewState;
  const periodLabel = formatPeriodLabel(period);

  const updateViewState = (updater: (prev: ProductsViewState) => ProductsViewState) => {
    if (searchParams.has('stock_status') || searchParams.has('status')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('stock_status');
      nextParams.delete('status');
      setSearchParams(nextParams, { replace: true });
    }
    setViewState((prev) => {
      const next = updater(prev);
      saveProductsViewState(next);
      return next;
    });
  };

  const startEdit = (field: EditableField, id: number, initialValue: string) => {
    setFeedback(null);
    updateViewState((prev) => ({
      ...prev,
      [field]: { ...prev[field], [id]: initialValue },
    }));
  };

  const updateEditDraft = (field: EditableField, id: number, value: string) => {
    updateViewState((prev) => ({
      ...prev,
      [field]: { ...prev[field], [id]: value },
    }));
  };

  const cancelEdit = (field: EditableField, id: number) => {
    updateViewState((prev) => ({
      ...prev,
      [field]: omitNumericKey(prev[field], id),
    }));
  };

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['products', search, statusFilter, stockStatus, sort, period, page],
    queryFn: async () => {
      const res = await api.get<ProductsResponse>('/api/products', {
        params: {
          search,
          status: statusFilter,
          stock_status: stockStatus,
          sort,
          page,
          per_page: 10,
          ...buildPeriodApiParams(period),
        },
      });
      return res.data;
    },
  });

  const invalidateProductQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['products'] });
    void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
    void queryClient.invalidateQueries({ queryKey: ['pricing-calculator-table'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics-strategy'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const syncProducts = useMutation({
    mutationFn: async () => (await api.post<{ message: string }>('/api/products/sync')).data,
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      invalidateProductQueries();
      void queryClient.invalidateQueries({ queryKey: BRAND_LOGO_QUERY_KEY });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal sinkron produk.';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const savePrice = useMutation({
    mutationFn: async ({ id, original_price }: { id: number; original_price: number }) =>
      (await api.patch<{ message: string }>(`/api/variants/${id}/price`, { original_price })).data,
    onSuccess: (res, variables) => {
      setFeedback({ type: 'ok', text: res.message });
      cancelEdit('editingPrices', variables.id);
      invalidateProductQueries();
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal update harga.';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const saveStock = useMutation({
    mutationFn: async ({ id, stock }: { id: number; stock: number }) =>
      (await api.patch<{ message: string }>(`/api/variants/${id}/stock`, { stock })).data,
    onSuccess: (res, variables) => {
      setFeedback({ type: 'ok', text: res.message });
      cancelEdit('editingStocks', variables.id);
      invalidateProductQueries();
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal update stok.';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const handleSavePrice = (row: ProductRankingRow) => {
    const raw = (editingPrices[row.variant_id] ?? '').trim();
    const numericPrice = Number(raw);
    if (raw === '' || !Number.isFinite(numericPrice) || numericPrice < 100) {
      setFeedback({ type: 'err', text: 'Harga normal harus berupa angka minimal Rp 100.' });
      return;
    }
    setFeedback(null);
    setPendingSave({
      type: 'price',
      variantId: row.variant_id,
      label: `${row.item_name} — ${row.variant_name}`,
      value: numericPrice,
    });
  };

  const handleSaveStock = (row: ProductRankingRow) => {
    const raw = (editingStocks[row.variant_id] ?? '').trim();
    const numericStock = Number(raw);
    if (raw === '' || !Number.isInteger(numericStock) || numericStock < 0) {
      setFeedback({ type: 'err', text: 'Stok harus berupa bilangan bulat minimal 0.' });
      return;
    }
    setFeedback(null);
    setPendingSave({
      type: 'stock',
      variantId: row.variant_id,
      label: `${row.item_name} — ${row.variant_name}`,
      value: numericStock,
    });
  };

  const handleConfirmPendingSave = () => {
    if (!pendingSave) return;
    const target = pendingSave;
    setPendingSave(null);

    if (target.type === 'price') {
      savePrice.mutate({ id: target.variantId, original_price: target.value });
      return;
    }

    saveStock.mutate({ id: target.variantId, stock: target.value });
  };

  const itemsPage = data?.items;
  const rows = itemsPage?.data ?? [];
  const lowStockThreshold = data?.low_stock_threshold ?? 5;

  return (
    <AppLayout
      title="Produk dan Penjualan"
      subtitle="Pantau performa penjualan per produk, omzet, harga normal Shopee, serta sinkronisasi stok produk"
      actions={
        <>
          {isFetching && !isLoading && <InlineFetchingBadge label="Memperbarui data produk..." />}
          <Button onClick={() => syncProducts.mutate()} loading={syncProducts.isPending}>
            {!syncProducts.isPending && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            <span>Sync Produk Shopee</span>
          </Button>
        </>
      }
    >
      <div aria-live="polite" className="mb-4">
        {error && (
          <QueryErrorBanner
            message="Gagal memuat data produk. Pastikan backend Laravel (`localhost:8000`) dan sesi login aktif."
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
        <CardContent className="flex flex-wrap items-end justify-between gap-4">
          <search className="w-full max-w-sm">
            <form onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="product-search" className="mb-1 block text-xs font-medium text-ink-muted">
                Cari Nama Produk / SKU
              </label>
              <input
                id="product-search"
                type="search"
                value={search}
                onChange={(e) => {
                  const nextSearch = e.target.value;
                  updateViewState((prev) => ({ ...prev, search: nextSearch, page: 1 }));
                }}
                placeholder="Contoh: Mangga, Ayam, GF-028..."
                className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 py-1.5 text-sm text-ink"
              />
            </form>
          </search>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="product-status-filter" className="mb-1 block text-xs font-medium text-ink-muted">
                Status Shopee
              </label>
              <select
                id="product-status-filter"
                value={statusFilter}
                onChange={(e) => {
                  const nextStatus = e.target.value as ProductStatusFilter;
                  updateViewState((prev) => ({ ...prev, statusFilter: nextStatus, page: 1 }));
                }}
                className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
              >
                <option value="ALL">Semua Status ({data?.status_counts?.ALL ?? 0})</option>
                <option value="NORMAL">Normal ({data?.status_counts?.NORMAL ?? 0})</option>
                <option value="UNLIST">Sedang Diarsipkan ({data?.status_counts?.UNLIST ?? 0})</option>
              </select>
            </div>
            <div>
              <label htmlFor="product-stock-filter" className="mb-1 block text-xs font-medium text-ink-muted">
                Status Stok
              </label>
              <select
                id="product-stock-filter"
                value={stockStatus}
                onChange={(e) => {
                  const nextStockStatus = e.target.value as ProductStockFilter;
                  updateViewState((prev) => ({ ...prev, stockStatus: nextStockStatus, page: 1 }));
                }}
                className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
              >
                <option value="ALL">Semua Stok ({data?.stock_counts?.ALL ?? 0})</option>
                <option value="LOW_STOCK">
                  Stok Menipis 1–{lowStockThreshold} ({data?.stock_counts?.LOW_STOCK ?? 0})
                </option>
                <option value="OUT_OF_STOCK">Stok Habis 0 ({data?.stock_counts?.OUT_OF_STOCK ?? 0})</option>
                <option value="AVAILABLE">
                  Stok Aman &gt; {lowStockThreshold} ({data?.stock_counts?.AVAILABLE ?? 0})
                </option>
              </select>
            </div>
            <PeriodRangeFilter
              value={period}
              onChange={(nextPeriod) => {
                updateViewState((prev) => ({ ...prev, period: nextPeriod, page: 1 }));
              }}
              label="Periode Penjualan"
            />
            <div>
              <label htmlFor="ranking-sort" className="mb-1 block text-xs font-medium text-ink-muted">
                Urutan Kelarisan
              </label>
              <select
                id="ranking-sort"
                value={sort}
                onChange={(e) => {
                  const nextSort = e.target.value as ProductSortOrder;
                  updateViewState((prev) => ({ ...prev, sort: nextSort, page: 1 }));
                }}
                className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
              >
                <option value="asc">Paling Sedikit Terjual &rarr; Paling Laris</option>
                <option value="desc">Paling Laris &rarr; Paling Sedikit Terjual</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title={`Katalog & Performa Penjualan (${sort === 'asc' ? 'Paling Sedikit ke Paling Laris' : 'Paling Laris ke Paling Sepi'})`}
          subtitle={`Ringkasan terjual dan omzet periode ${periodLabel}, serta pengaturan harga normal dan stok Shopee`}
        />
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="products-sales-table-caption"
          className="table-scroll-region"
        >
          {isLoading ? (
            <LoadingState label="Memuat data produk & penjualan..." />
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <caption id="products-sales-table-caption" className="visually-hidden">
                Tabel produk, performa penjualan, omzet, harga normal, dan stok Shopee
              </caption>
              <thead className="border-b border-line bg-subtle text-center text-xs uppercase text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 text-center">Produk &amp; Varian</th>
                  <th scope="col" className="px-4 py-3 text-center">Terjual ({data?.period_days ?? 30}h)</th>
                  <th scope="col" className="px-4 py-3 text-center">Omzet ({data?.period_days ?? 30}h)</th>
                  <th scope="col" className="px-4 py-3 text-center">Harga Normal</th>
                  <th scope="col" className="px-4 py-3 text-center">Stok</th>
                  <th scope="col" className="px-4 py-3 text-center">Terakhir Terjual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-muted">
                      <p>Tidak ada produk yang cocok dengan filter saat ini.</p>
                      {(statusFilter !== 'ALL' || stockStatus !== 'ALL' || search !== '') && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => updateViewState(() => getDefaultProductsViewState())}
                          className="mt-3 min-h-8 px-3 py-1 text-xs"
                        >
                          Reset Filter Produk
                        </Button>
                      )}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const statusMeta = getProductStatusMeta(row.product_status);
                    const stockAlert = getProductStockAlertMeta(row.stock, lowStockThreshold);
                    const normalPrice = row.original_price ?? row.current_price;
                    const isEditingPrice = row.variant_id in editingPrices;
                    const isEditingStock = row.variant_id in editingStocks;

                    return (
                      <tr key={row.variant_id} className="hover:bg-hover">
                        <th scope="row" className="px-4 py-3 text-left font-medium text-ink">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{row.item_name}</span>
                            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                          </div>
                          <div className="mt-0.5 text-xs font-normal text-ink-muted">
                            {row.variant_name} • SKU: <code>{row.sku || '-'}</code> • Jual aktif:{' '}
                            {formatRupiah(row.current_price)}
                          </div>
                        </th>
                        <td className="px-4 py-3 text-center font-semibold">
                          <Badge tone={row.qty_sold_period <= 3 ? 'warning' : 'success'}>
                            {row.qty_sold_period} pcs
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center font-medium text-ink">
                          {formatRupiah(row.revenue_period)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <InlineNumberEditor
                            displayValue={formatRupiah(normalPrice)}
                            isEditing={isEditingPrice}
                            draftValue={editingPrices[row.variant_id] ?? String(normalPrice)}
                            inputAriaLabel={`Harga normal ${row.item_name} ${row.variant_name}`}
                            editButtonAriaLabel={`Edit harga normal ${row.item_name} ${row.variant_name}`}
                            inputWidthClass="w-24"
                            isSaving={savePrice.isPending && savePrice.variables?.id === row.variant_id}
                            onStartEdit={() => startEdit('editingPrices', row.variant_id, String(normalPrice))}
                            onDraftChange={(val) => updateEditDraft('editingPrices', row.variant_id, val)}
                            onSave={() => handleSavePrice(row)}
                            onCancel={() => cancelEdit('editingPrices', row.variant_id)}
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <InlineNumberEditor
                              displayValue={`${row.stock} unit`}
                              isEditing={isEditingStock}
                              draftValue={editingStocks[row.variant_id] ?? String(row.stock)}
                              inputAriaLabel={`Stok ${row.item_name} ${row.variant_name}`}
                              editButtonAriaLabel={`Edit stok ${row.item_name} ${row.variant_name}`}
                              inputWidthClass="w-20"
                              isSaving={saveStock.isPending && saveStock.variables?.id === row.variant_id}
                              onStartEdit={() => startEdit('editingStocks', row.variant_id, String(row.stock))}
                              onDraftChange={(val) => updateEditDraft('editingStocks', row.variant_id, val)}
                              onSave={() => handleSaveStock(row)}
                              onCancel={() => cancelEdit('editingStocks', row.variant_id)}
                            />
                            {stockAlert && <Badge tone={stockAlert.tone}>{stockAlert.label}</Badge>}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center text-xs text-ink-muted">
                          {formatDate(row.last_sold_at)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
        {itemsPage && (
          <PaginationControls
            currentPage={itemsPage.current_page}
            lastPage={itemsPage.last_page}
            total={itemsPage.total}
            itemLabel="produk"
            onPageChange={(nextPage) => updateViewState((prev) => ({ ...prev, page: nextPage }))}
          />
        )}
      </Card>

      <ConfirmActionModal
        open={Boolean(pendingSave)}
        ariaLabel={pendingSave?.type === 'price' ? 'Konfirmasi Perubahan Harga Normal' : 'Konfirmasi Perubahan Stok'}
        message={
          pendingSave?.type === 'price' ? (
            <>
              Jika Anda melanjutkan proses ini maka <strong>harga di akun Shopee Anda akan berubah</strong>.
            </>
          ) : (
            <>
              Jika Anda melanjutkan proses ini maka <strong>stok di akun Shopee Anda akan berubah</strong>.
            </>
          )
        }
        details={
          pendingSave && (
            <>
              Produk target: <strong className="text-ink">{pendingSave.label}</strong> (
              {pendingSave.type === 'price' ? 'Harga Normal baru: ' : 'Stok baru: '}
              <strong className="text-ink">
                {pendingSave.type === 'price' ? formatRupiah(pendingSave.value) : `${pendingSave.value} unit`}
              </strong>
              )
            </>
          )
        }
        onCancel={() => setPendingSave(null)}
        onConfirm={handleConfirmPendingSave}
      />
    </AppLayout>
  );
}
