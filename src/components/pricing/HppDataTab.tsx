import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { QueryErrorBanner } from '@/components/ui/QueryErrorBanner';
import { api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import {
  loadPricingViewState,
  updatePricingViewState,
  type PricingViewState,
} from '@/lib/pricingViewState';
import { getProductStatusMeta, getProductStockAlertMeta } from '@/lib/productStatus';
import type { ProductStatusFilter } from '@/lib/sessionStorage';
import type { HppTableRow, PaginatedResponse } from '@/types/api';

interface PricingTableResponse {
  hpp_table: PaginatedResponse<HppTableRow>;
  status_counts?: {
    ALL: number;
    NORMAL: number;
    UNLIST: number;
  };
  low_stock_threshold?: number;
}

export function HppDataTab() {
  const [viewState, setViewState] = useState<PricingViewState>(loadPricingViewState);
  const { search, statusFilter, page } = viewState;

  const patchFilters = (patch: Partial<Pick<PricingViewState, 'search' | 'statusFilter' | 'page'>>) => {
    setViewState(updatePricingViewState((prev) => ({ ...prev, ...patch })));
  };

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['pricing-calculator-table', search, statusFilter, page],
    queryFn: async () => {
      const res = await api.get<PricingTableResponse>('/api/pricing-calculator', {
        params: { search, status: statusFilter, page, per_page: 10 },
      });
      return res.data;
    },
  });

  const hppPage = data?.hpp_table;
  const rows = hppPage?.data ?? [];
  const lowStockThreshold = data?.low_stock_threshold ?? 5;

  return (
    <div id="panel-hpp-table" role="tabpanel" aria-labelledby="tab-hpp-table" className="space-y-6">
      {error && (
        <QueryErrorBanner
          message="Gagal memuat tabel data HPP produk. Pastikan backend Laravel (`localhost:8000`) dan sesi login aktif."
          onRetry={() => void refetch()}
          className="mb-0"
        />
      )}
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-4">
          <search className="w-full max-w-sm">
            <form onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="hpp-search" className="mb-1 block text-xs font-medium text-ink-muted">
                Cari Nama Produk / SKU
              </label>
              <input
                id="hpp-search"
                type="search"
                value={search}
                onChange={(e) => patchFilters({ search: e.target.value, page: 1 })}
                placeholder="Contoh: Jeruk, Mangga, GF-028..."
                className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 py-1.5 text-sm text-ink"
              />
            </form>
          </search>

          <div className="flex flex-wrap items-end gap-3">
            {isFetching && !isLoading && <InlineFetchingBadge label="Memperbarui data HPP..." />}
            <div>
              <label htmlFor="hpp-status-filter" className="mb-1 block text-xs font-medium text-ink-muted">
                Status Shopee
              </label>
              <select
                id="hpp-status-filter"
                value={statusFilter}
                onChange={(e) => patchFilters({ statusFilter: e.target.value as ProductStatusFilter, page: 1 })}
                className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
              >
                <option value="ALL">Semua Status ({data?.status_counts?.ALL ?? 0})</option>
                <option value="NORMAL">Normal ({data?.status_counts?.NORMAL ?? 0})</option>
                <option value="UNLIST">Sedang Diarsipkan ({data?.status_counts?.UNLIST ?? 0})</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title="Data HPP, Modal Tertahan & Target Profit Produk"
          subtitle="Pantau modal barang, biaya packing, nilai modal yang tertahan di stok gudang, target profit bersih, serta harga jual Shopee."
        />
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="hpp-table-caption"
          className="table-scroll-region"
        >
          {isLoading ? (
            <LoadingState label="Memuat data HPP produk..." />
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <caption id="hpp-table-caption" className="visually-hidden">
                Tabel HPP produk, target profit, harga jual, modal tertahan, dan stok
              </caption>
              <thead className="border-b border-line bg-subtle text-center text-xs uppercase text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 text-center">Produk &amp; Varian</th>
                  <th scope="col" className="px-4 py-3 text-center">HPP + Packing</th>
                  <th scope="col" className="px-4 py-3 text-center">Target Profit</th>
                  <th scope="col" className="px-4 py-3 text-center">Harga Jual</th>
                  <th scope="col" className="px-4 py-3 text-center">Modal Tertahan</th>
                  <th scope="col" className="px-4 py-3 text-center">Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-muted">
                      Tidak ada data HPP produk yang cocok dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const statusMeta = getProductStatusMeta(row.product?.status);
                    const stockAlert = getProductStockAlertMeta(row.stock, lowStockThreshold);
                    const productName = row.product?.item_name || row.variant_name;
                    return (
                      <tr key={row.id} className="hover:bg-hover">
                        <th scope="row" className="px-4 py-3 text-left font-medium text-ink">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{productName}</span>
                            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                          </div>
                          <div className="mt-0.5 text-xs font-normal text-ink-muted">
                            {row.variant_name} • SKU: <code>{row.sku || '-'}</code>
                          </div>
                        </th>
                        <td className="px-4 py-3 text-center">
                          <div className="font-semibold text-ink">{formatRupiah(row.unit_hpp)}</div>
                          <div className="text-xs text-ink-muted">
                            Modal {formatRupiah(row.hpp_amount)} + Pack {formatRupiah(row.packaging_cost)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center font-medium text-ink">
                          {row.target_margin_percent}%
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="font-medium text-ink">{formatRupiah(row.current_price)}</div>
                          {row.original_price > row.current_price && (
                            <div className="text-xs text-ink-muted">Normal {formatRupiah(row.original_price)}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-ink">
                          {formatRupiah(row.trapped_capital)}
                        </td>
                        <td className="px-4 py-3 text-center text-ink">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span>{row.stock} unit</span>
                            {stockAlert && <Badge tone={stockAlert.tone}>{stockAlert.label}</Badge>}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
        {hppPage && (
          <PaginationControls
            currentPage={hppPage.current_page}
            lastPage={hppPage.last_page}
            total={hppPage.total}
            itemLabel="produk"
            onPageChange={(nextPage) => patchFilters({ page: nextPage })}
          />
        )}
      </Card>
    </div>
  );
}
