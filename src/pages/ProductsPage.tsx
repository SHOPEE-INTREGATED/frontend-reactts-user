import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { PeriodRangeFilter } from '@/components/filters/PeriodRangeFilter';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { api } from '@/lib/api';
import { clearCalculatorDraftForVariant } from '@/lib/calculatorDrafts';
import { formatDate, formatRupiah } from '@/lib/format';
import {
  buildPeriodApiParams,
  createDefaultPeriodState,
  formatPeriodLabel,
  type PeriodFilterState,
} from '@/lib/period';
import { getProductStatusMeta } from '@/lib/productStatus';
import type { Product, ProductRankingRow, ProductVariant } from '@/types/api';

interface ProductsResponse {
  products: Product[];
  ranking: ProductRankingRow[];
  status_counts?: {
    ALL: number;
    NORMAL: number;
    UNLIST: number;
    SOLDOUT: number;
  };
  period_days: number;
}

export function ProductsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NORMAL' | 'UNLIST' | 'SOLDOUT'>('ALL');
  const [sort, setSort] = useState<'asc' | 'desc'>('asc');
  const [period, setPeriod] = useState<PeriodFilterState>(() => createDefaultPeriodState('30'));
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);
  const [hppForm, setHppForm] = useState({ hpp_amount: '', packaging_cost: '', target_margin_percent: '', note: '' });
  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<number, string>>({});

  const periodLabel = formatPeriodLabel(period);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['products', search, statusFilter, sort, period],
    queryFn: async () => {
      const res = await api.get<ProductsResponse>('/api/products', {
        params: { search, status: statusFilter, sort, ...buildPeriodApiParams(period) },
      });
      return res.data;
    },
  });

  const syncProducts = useMutation({
    mutationFn: async () => (await api.post<{ message: string }>('/api/products/sync')).data,
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal sinkron produk.';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const saveHpp = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, string | number> }) =>
      (await api.patch<{ message: string }>(`/api/variants/${id}/hpp`, payload)).data,
    onSuccess: (res, variables) => {
      clearCalculatorDraftForVariant(String(variables.id));
      setFeedback({ type: 'ok', text: res.message });
      setEditingVariant(null);
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
    },
  });

  const saveStock = useMutation({
    mutationFn: async ({ id, stock }: { id: number; stock: number }) =>
      (await api.patch<{ message: string }>(`/api/variants/${id}/stock`, { stock })).data,
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
    },
  });

  const savePrice = useMutation({
    mutationFn: async ({ id, original_price }: { id: number; original_price: number }) =>
      (await api.patch<{ message: string }>(`/api/variants/${id}/price`, { original_price })).data,
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal update harga.';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const openEditHpp = (variant: ProductVariant) => {
    setEditingVariant(variant);
    setHppForm({
      hpp_amount: String(variant.hpp_amount),
      packaging_cost: String(variant.packaging_cost),
      target_margin_percent: String(variant.target_margin_percent),
      note: '',
    });
  };

  const handleHppSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingVariant) return;
    saveHpp.mutate({
      id: editingVariant.id,
      payload: {
        hpp_amount: Number(hppForm.hpp_amount),
        packaging_cost: Number(hppForm.packaging_cost),
        target_margin_percent: Number(hppForm.target_margin_percent),
        note: hppForm.note || 'Update HPP manual',
      },
    });
  };

  return (
    <AppLayout
      title="Produk, HPP, Stok & Ranking Penjualan"
      subtitle="Kelola modal (HPP + packing), update harga/stok Shopee, serta pantau produk paling sepi hingga paling laris"
      actions={
        <>
          {isFetching && !isLoading && <InlineFetchingBadge label="Memperbarui katalog..." />}
          <Button onClick={() => syncProducts.mutate()} loading={syncProducts.isPending}>
            {!syncProducts.isPending && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            <span>Sync Produk Shopee</span>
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
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Contoh: Salmon, GF-AYM..."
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
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'NORMAL' | 'UNLIST' | 'SOLDOUT')}
                className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
              >
                <option value="ALL">Semua Status ({data?.status_counts?.ALL ?? 0})</option>
                <option value="NORMAL">Normal ({data?.status_counts?.NORMAL ?? 0})</option>
                <option value="UNLIST">Sedang Diarsipkan ({data?.status_counts?.UNLIST ?? 0})</option>
                {(data?.status_counts?.SOLDOUT ?? 0) > 0 && (
                  <option value="SOLDOUT">Stok Habis ({data?.status_counts?.SOLDOUT ?? 0})</option>
                )}
              </select>
            </div>
            <PeriodRangeFilter value={period} onChange={setPeriod} label="Periode Ranking" />
            <div>
              <label htmlFor="ranking-sort" className="mb-1 block text-xs font-medium text-ink-muted">
                Urutan Kelarisan
              </label>
              <select
                id="ranking-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as 'asc' | 'desc')}
                className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
              >
                <option value="asc">Paling Sedikit Terjual &rarr; Paling Laris</option>
                <option value="desc">Paling Laris &rarr; Paling Sedikit Terjual</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader
          title={`Ranking Produk (${sort === 'asc' ? 'Paling Sedikit ke Paling Banyak Terjual' : 'Paling Laris ke Paling Sepi'})`}
          subtitle={`Agregasi penjualan periode ${periodLabel} + modal stok tertahan`}
        />
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="ranking-table-caption"
          className="table-scroll-region"
        >
          <table className="w-full border-collapse text-left text-sm">
            <caption id="ranking-table-caption" className="visually-hidden">
              Tabel ranking penjualan produk per varian
            </caption>
            <thead className="border-b border-line bg-subtle text-xs uppercase text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">SKU / Produk</th>
                <th scope="col" className="px-4 py-3 text-right">Terjual ({data?.period_days ?? 30}h)</th>
                <th scope="col" className="px-4 py-3 text-right">Stok</th>
                <th scope="col" className="px-4 py-3 text-right">Modal Tertahan</th>
                <th scope="col" className="px-4 py-3 text-right">Est. Margin</th>
                <th scope="col" className="px-4 py-3">Terakhir Terjual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isLoading && (
                <tr>
                  <td colSpan={6} className="p-4">
                    <LoadingState label="Menghitung ranking produk..." />
                  </td>
                </tr>
              )}
              {(data?.ranking ?? []).map((row) => {
                const statusMeta = getProductStatusMeta(row.product_status);
                return (
                  <tr key={row.variant_id} className="hover:bg-hover">
                    <th scope="row" className="px-4 py-3 font-medium text-ink">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{row.item_name}</span>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>
                      <div className="text-xs font-normal text-ink-muted">
                        {row.variant_name} • <code>{row.sku || '-'}</code>
                      </div>
                    </th>
                    <td className="px-4 py-3 text-right font-semibold">
                      <Badge tone={row.qty_sold_period <= 3 ? 'warning' : 'success'}>
                        {row.qty_sold_period} pcs
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">{row.stock}</td>
                    <td className="px-4 py-3 text-right font-medium text-ink">{formatRupiah(row.trapped_capital)}</td>
                    <td className="px-4 py-3 text-right">{row.estimated_margin_percent}%</td>
                    <td className="px-4 py-3 text-xs text-ink-muted">{formatDate(row.last_sold_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Master Katalog, HPP & Sinkronisasi Stok/Harga"
          subtitle="Edit modal HPP + biaya packing, stok, dan harga jual produk Shopee."
        />
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="catalog-table-caption"
          className="table-scroll-region"
        >
          {isLoading ? (
            <LoadingState label="Memuat katalog produk & HPP..." />
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <caption id="catalog-table-caption" className="visually-hidden">
                Tabel manajemen HPP, stok, dan harga produk Shopee
              </caption>
              <thead className="border-b border-line bg-subtle text-xs uppercase text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Produk &amp; Varian</th>
                  <th scope="col" className="px-4 py-3 text-right">HPP + Packing</th>
                  <th scope="col" className="px-4 py-3">Harga Normal</th>
                  <th scope="col" className="px-4 py-3">Stok</th>
                  <th scope="col" className="px-4 py-3 text-right">Aksi HPP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(data?.products ?? []).flatMap((product) =>
                  product.variants.map((variant) => {
                    const statusMeta = getProductStatusMeta(product.status);
                    const stockVal = stockDrafts[variant.id] ?? String(variant.stock);
                    const priceVal = priceDrafts[variant.id] ?? String(variant.original_price);

                    return (
                      <tr key={variant.id} className="hover:bg-hover">
                        <th scope="row" className="px-4 py-3 font-medium text-ink">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{product.item_name}</span>
                            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                          </div>
                          <div className="mt-0.5 text-xs font-normal text-ink-muted">
                            {variant.variant_name} • SKU: <code>{variant.sku || '-'}</code> • Jual aktif:{' '}
                            {formatRupiah(variant.current_price)}
                          </div>
                        </th>
                        <td className="px-4 py-3 text-right">
                          <div className="font-semibold text-ink">
                            {formatRupiah(variant.hpp_amount + variant.packaging_cost)}
                          </div>
                          <div className="text-xs text-ink-muted">
                            Modal {formatRupiah(variant.hpp_amount)} + Pack {formatRupiah(variant.packaging_cost)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Harga normal ${product.item_name} ${variant.variant_name}`}
                              value={priceVal}
                              onChange={(e) => setPriceDrafts((p) => ({ ...p, [variant.id]: e.target.value }))}
                              className="min-h-9 w-28 rounded-md border border-line-input bg-input px-2 py-1 text-sm text-ink"
                            />
                            <Button
                              variant="outline"
                              disabled={savePrice.isPending}
                              onClick={() =>
                                savePrice.mutate({ id: variant.id, original_price: Number(priceVal) })
                              }
                              className="min-h-9 px-2.5 py-1 text-xs"
                            >
                              Simpan
                            </Button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Stok ${product.item_name} ${variant.variant_name}`}
                              value={stockVal}
                              onChange={(e) => setStockDrafts((p) => ({ ...p, [variant.id]: e.target.value }))}
                              className="min-h-9 w-20 rounded-md border border-line-input bg-input px-2 py-1 text-sm text-ink"
                            />
                            <Button
                              variant="outline"
                              disabled={saveStock.isPending}
                              onClick={() => saveStock.mutate({ id: variant.id, stock: Number(stockVal) })}
                              className="min-h-9 px-2.5 py-1 text-xs"
                            >
                              Update
                            </Button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="secondary" onClick={() => openEditHpp(variant)} className="min-h-9 px-3 py-1 text-xs">
                            Edit HPP
                          </Button>
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {editingVariant && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit HPP ${editingVariant.variant_name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <Card className="w-full max-w-md">
            <CardHeader title={`Edit HPP — ${editingVariant.variant_name}`} subtitle={`SKU: ${editingVariant.sku || '-'}`} />
            <CardContent>
              <form onSubmit={handleHppSubmit} className="space-y-4">
                <div>
                  <label htmlFor="hpp_amount" className="mb-1 block text-sm font-medium text-ink">
                    Modal Barang / HPP (Rp)
                  </label>
                  <input
                    id="hpp_amount"
                    type="text"
                    inputMode="numeric"
                    required
                    value={hppForm.hpp_amount}
                    onChange={(e) => setHppForm((f) => ({ ...f, hpp_amount: e.target.value }))}
                    className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="packaging_cost" className="mb-1 block text-sm font-medium text-ink">
                    Biaya Packing / Ice Gel / Box (Rp)
                  </label>
                  <input
                    id="packaging_cost"
                    type="text"
                    inputMode="numeric"
                    required
                    value={hppForm.packaging_cost}
                    onChange={(e) => setHppForm((f) => ({ ...f, packaging_cost: e.target.value }))}
                    className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="target_margin" className="mb-1 block text-sm font-medium text-ink">
                    Target Margin (%)
                  </label>
                  <input
                    id="target_margin"
                    type="text"
                    inputMode="decimal"
                    required
                    value={hppForm.target_margin_percent}
                    onChange={(e) => setHppForm((f) => ({ ...f, target_margin_percent: e.target.value }))}
                    className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="hpp_note" className="mb-1 block text-sm font-medium text-ink">
                    Catatan Perubahan (opsional)
                  </label>
                  <input
                    id="hpp_note"
                    type="text"
                    value={hppForm.note}
                    onChange={(e) => setHppForm((f) => ({ ...f, note: e.target.value }))}
                    placeholder="Mis. Kenaikan harga daging dari supplier"
                    className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setEditingVariant(null)}>
                    Batal
                  </Button>
                  <Button type="submit" loading={saveHpp.isPending}>
                    {saveHpp.isPending ? 'Menyimpan...' : 'Simpan HPP'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
