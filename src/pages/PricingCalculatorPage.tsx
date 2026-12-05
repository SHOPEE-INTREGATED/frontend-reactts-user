import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { ShopeeFeeSchemaFields } from '@/components/pricing/ShopeeFeeSchemaFields';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import { getProductStatusMeta } from '@/lib/productStatus';
import {
  computeDraftTotals,
  createEmptyFeeSchemaDraft,
  draftToFeePayload,
  feeConfigToDraft,
  type FeeSchemaDraft,
} from '@/lib/shopeeFeeSchema';
import type { ProductVariant, ShopFeeConfig } from '@/types/api';

interface CalculationResult {
  fee_config: ShopFeeConfig;
  recommendation: {
    unit_hpp: number;
    fee_percent_rate: number;
    fixed_fee_per_order: number;
    target_percent: number;
    break_even_price: number;
    recommended_price: number;
    simulation: {
      selling_price: number;
      unit_hpp: number;
      shopee_percent_deduction: number;
      fixed_fee_deduction: number;
      total_deduction: number;
      estimated_escrow: number;
      estimated_net_profit: number;
      net_margin_percent: number;
      markup_on_hpp_percent: number;
      is_loss: boolean;
    };
  };
}

interface DraftInputs {
  variantId: string;
  hppAmount: string;
  packagingCost: string;
  targetPercent: string;
}

interface CalcSnapshot extends DraftInputs {
  feeConfigId: string;
  nonce: number;
}

function buildDefaultDraft(variant: ProductVariant): DraftInputs {
  return {
    variantId: String(variant.id),
    hppAmount: String(variant.hpp_amount),
    packagingCost: String(variant.packaging_cost),
    targetPercent: String(variant.target_margin_percent),
  };
}

export function PricingCalculatorPage() {
  const queryClient = useQueryClient();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [draft, setDraft] = useState<DraftInputs | null>(null);
  const [submittedCalc, setSubmittedCalc] = useState<CalcSnapshot | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [feeDraft, setFeeDraft] = useState<FeeSchemaDraft>(createEmptyFeeSchemaDraft);

  const { data, isLoading } = useQuery({
    queryKey: ['pricing-calculator'],
    queryFn: async () =>
      (await api.get<{ fee_configs: ShopFeeConfig[]; variants: ProductVariant[] }>('/api/pricing-calculator')).data,
  });

  const variants = data?.variants ?? [];
  const selectedVariant = variants.find((item) => String(item.id) === selectedVariantId) ?? variants[0];
  const effectiveVariantId = selectedVariant ? String(selectedVariant.id) : '';

  const defaultFeeConfig = data?.fee_configs.find((c) => c.is_default) ?? data?.fee_configs[0];
  const effectiveFeeConfigId = defaultFeeConfig ? String(defaultFeeConfig.id) : '';

  const activeDraft: DraftInputs | null =
    selectedVariant && draft?.variantId === effectiveVariantId
      ? draft
      : selectedVariant
        ? buildDefaultDraft(selectedVariant)
        : null;

  const activeCalcInput: CalcSnapshot | null =
    selectedVariant && effectiveFeeConfigId
      ? submittedCalc && submittedCalc.variantId === effectiveVariantId
        ? submittedCalc
        : {
            ...buildDefaultDraft(selectedVariant),
            feeConfigId: effectiveFeeConfigId,
            nonce: 0,
          }
      : null;

  const isDirty = Boolean(
    activeDraft &&
      activeCalcInput &&
      (activeDraft.hppAmount !== activeCalcInput.hppAmount ||
        activeDraft.packagingCost !== activeCalcInput.packagingCost ||
        activeDraft.targetPercent !== activeCalcInput.targetPercent ||
        effectiveFeeConfigId !== activeCalcInput.feeConfigId),
  );

  const updateDraft = (patch: Partial<Omit<DraftInputs, 'variantId'>>) => {
    if (!activeDraft) return;
    setApplyFeedback(null);
    setDraft({
      ...activeDraft,
      ...patch,
    });
  };

  const calcQuery = useQuery({
    queryKey: [
      'pricing-calc-result',
      activeCalcInput?.variantId,
      activeCalcInput?.feeConfigId,
      activeCalcInput?.hppAmount,
      activeCalcInput?.packagingCost,
      activeCalcInput?.targetPercent,
      activeCalcInput?.nonce,
    ],
    enabled: Boolean(activeCalcInput),
    queryFn: async () => {
      if (!activeCalcInput) {
        throw new Error('Produk Shopee belum tersedia.');
      }
      const res = await api.post<CalculationResult>('/api/pricing-calculator/calculate', {
        hpp_amount: Number(activeCalcInput.hppAmount),
        packaging_cost: Number(activeCalcInput.packagingCost),
        fee_config_id: Number(activeCalcInput.feeConfigId),
        target_margin_percent: Number(activeCalcInput.targetPercent),
      });
      return res.data;
    },
  });

  const syncProducts = useMutation({
    mutationFn: async () => (await api.post<{ message: string }>('/api/products/sync')).data,
    onSuccess: (res) => {
      setApplyFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal sinkron produk dari Shopee.';
      setApplyFeedback({ type: 'err', text: msg });
    },
  });

  const saveFeeSchema = useMutation({
    mutationFn: async () => {
      const payload = draftToFeePayload(feeDraft, defaultFeeConfig);
      if (defaultFeeConfig) {
        return (await api.put<{ message: string; fee_config: ShopFeeConfig }>(`/api/fee-configs/${defaultFeeConfig.id}`, payload)).data;
      }
      return (await api.post<{ message: string; fee_config: ShopFeeConfig }>('/api/fee-configs', payload)).data;
    },
    onSuccess: (res) => {
      setFeeModalOpen(false);
      setApplyFeedback({ type: 'ok', text: res.message });
      const nextFeeId = String(res.fee_config.id);
      if (activeDraft) {
        setSubmittedCalc({
          ...activeDraft,
          feeConfigId: nextFeeId,
          nonce: (submittedCalc?.nonce ?? 0) + 1,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
      void queryClient.invalidateQueries({ queryKey: ['fee-configs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menyimpan skema potongan Shopee.';
      setApplyFeedback({ type: 'err', text: msg });
    },
  });

  const rec = calcQuery.data?.recommendation;

  const targetMarginForProduct = (() => {
    if (!activeCalcInput) return 0;
    return Math.min(90, Math.max(0, Number(Number(activeCalcInput.targetPercent || 0).toFixed(2))));
  })();

  const applyPricing = useMutation({
    mutationFn: async () => {
      if (!selectedVariant || !rec || !activeCalcInput) {
        throw new Error('Hasil perhitungan belum siap diterapkan.');
      }
      const res = await api.patch<{ message: string; variant: ProductVariant }>(`/api/variants/${selectedVariant.id}/pricing`, {
        original_price: rec.recommended_price,
        hpp_amount: Number(activeCalcInput.hppAmount),
        packaging_cost: Number(activeCalcInput.packagingCost),
        target_margin_percent: targetMarginForProduct,
        note: `Penyesuaian harga (${formatRupiah(rec.recommended_price)}) & HPP dari Kalkulator`,
      });
      return res.data;
    },
    onSuccess: (res) => {
      setApplyFeedback({ type: 'ok', text: res.message });
      const syncedDraft: DraftInputs = {
        variantId: String(res.variant.id),
        hppAmount: String(res.variant.hpp_amount),
        packagingCost: String(res.variant.packaging_cost),
        targetPercent: String(res.variant.target_margin_percent),
      };
      setDraft(syncedDraft);
      if (effectiveFeeConfigId) {
        setSubmittedCalc({
          ...syncedDraft,
          feeConfigId: effectiveFeeConfigId,
          nonce: (submittedCalc?.nonce ?? 0) + 1,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
      void queryClient.invalidateQueries({ queryKey: ['strategy-analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menyesuaikan harga & HPP ke produk.';
      setApplyFeedback({ type: 'err', text: msg });
    },
  });

  const handleVariantPick = (id: string) => {
    setSelectedVariantId(id);
    setApplyFeedback(null);
    const v = variants.find((item) => String(item.id) === id);
    if (v && effectiveFeeConfigId) {
      const freshDraft = buildDefaultDraft(v);
      setDraft(freshDraft);
      setSubmittedCalc({
        ...freshDraft,
        feeConfigId: effectiveFeeConfigId,
        nonce: (submittedCalc?.nonce ?? 0) + 1,
      });
    } else {
      setDraft(null);
      setSubmittedCalc(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeDraft || !effectiveFeeConfigId) return;
    setApplyFeedback(null);
    setSubmittedCalc({
      ...activeDraft,
      feeConfigId: effectiveFeeConfigId,
      nonce: (submittedCalc?.nonce ?? 0) + 1,
    });
  };

  const handleOpenFeeModal = () => {
    setFeeDraft(feeConfigToDraft(defaultFeeConfig));
    setFeeModalOpen(true);
  };

  const handleFeeModalSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveFeeSchema.mutate();
  };

  const selectedStatusMeta = selectedVariant ? getProductStatusMeta(selectedVariant.product?.status) : null;
  const activeFeeTotals = computeDraftTotals(feeConfigToDraft(defaultFeeConfig));

  return (
    <AppLayout
      title="Kalkulator HPP & Rekomendasi Harga Jual"
      subtitle="Pilih barang langsung dari katalog Shopee, atur Skema Potongan Shopee Anda, lalu hitung harga jual yang menutup Modal + Packing + Potongan Shopee + Target Profit"
      actions={
        <Button variant="outline" onClick={() => syncProducts.mutate()} loading={syncProducts.isPending}>
          {!syncProducts.isPending && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
          <span>Sync Produk Shopee</span>
        </Button>
      }
    >
      {!isLoading && variants.length === 0 ? (
        <Card>
          <CardHeader
            title="Belum Ada Produk dari Akun Shopee"
            subtitle="Semua barang dagangan pada kalkulator ini diambil langsung dari produk akun Shopee yang terintegrasi."
          />
          <CardContent className="space-y-4">
            <p className="text-sm text-ink-muted">
              Hubungkan toko Shopee Anda di menu Pengaturan atau klik tombol sinkronisasi untuk menarik produk aktif dan diarsipkan.
            </p>
            <Button onClick={() => syncProducts.mutate()} loading={syncProducts.isPending}>
              {!syncProducts.isPending && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
              <span>Sync Produk Shopee Sekarang</span>
            </Button>
            {applyFeedback && (
              <p className={`text-sm ${applyFeedback.type === 'ok' ? 'text-tone-success-ink' : 'text-tone-danger-ink'}`}>
                {applyFeedback.text}
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader title="Produk Shopee & Parameter Harga" />
            <CardContent>
              {isLoading || !activeDraft ? (
                <LoadingState label="Memuat produk dari katalog Shopee..." />
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="calc-variant" className="mb-1 block text-sm font-medium text-ink">
                      Pilih Produk dari Akun Shopee
                    </label>
                    <select
                      id="calc-variant"
                      required
                      value={effectiveVariantId}
                      onChange={(e) => handleVariantPick(e.target.value)}
                      className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                    >
                      {variants.map((v) => {
                        const statusLabel = getProductStatusMeta(v.product?.status).label;
                        return (
                          <option key={v.id} value={v.id}>
                            {v.product?.item_name} — {v.variant_name} ({v.sku || 'Tanpa SKU'}) • {statusLabel}
                          </option>
                        );
                      })}
                    </select>

                    {selectedVariant && selectedStatusMeta && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-subtle px-3 py-2 text-xs">
                        <Badge tone={selectedStatusMeta.tone}>{selectedStatusMeta.label}</Badge>
                        <span className="text-ink-muted">
                          Harga saat ini: <strong className="text-ink">{formatRupiah(selectedVariant.current_price)}</strong>
                        </span>
                        <span className="text-ink-muted">• Stok: {selectedVariant.stock}</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-line bg-subtle p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-ink">Skema Potongan Shopee</p>
                        <p className="text-xs text-ink-muted">
                          Aktif: <strong className="text-ink">{activeFeeTotals.percentTotal}%</strong> +{' '}
                          <strong className="text-ink">{formatRupiah(activeFeeTotals.fixedTotal)}</strong> / order
                        </p>
                      </div>
                      <Button type="button" variant="outline" onClick={handleOpenFeeModal}>
                        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                        <span>Skema Potongan Shopee</span>
                      </Button>
                    </div>
                    {activeFeeTotals.activePrograms.length > 0 && (
                      <p className="mt-2 text-[11px] text-ink-muted">
                        Program aktif:{' '}
                        {activeFeeTotals.activePrograms.map((p) => `${p.label} (${p.rate}%)`).join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="calc-hpp" className="mb-1 block text-sm font-medium text-ink">
                        Modal Barang (Rp)
                      </label>
                      <input
                        id="calc-hpp"
                        type="text"
                        inputMode="numeric"
                        required
                        value={activeDraft.hppAmount}
                        onChange={(e) => updateDraft({ hppAmount: e.target.value })}
                        className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                      />
                    </div>
                    <div>
                      <label htmlFor="calc-pack" className="mb-1 block text-sm font-medium text-ink">
                        Biaya Packing (Rp)
                      </label>
                      <input
                        id="calc-pack"
                        type="text"
                        inputMode="numeric"
                        required
                        value={activeDraft.packagingCost}
                        onChange={(e) => updateDraft({ packagingCost: e.target.value })}
                        className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="calc-target" className="mb-1 block text-sm font-medium text-ink">
                      Target Profit Bersih (%)
                    </label>
                    <input
                      id="calc-target"
                      type="text"
                      inputMode="decimal"
                      required
                      value={activeDraft.targetPercent}
                      onChange={(e) => updateDraft({ targetPercent: e.target.value })}
                      className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                    />
                    <p className="mt-1 text-xs text-ink-muted">
                      Persentase keuntungan bersih dari harga jual setelah menutup modal, packing, dan skema potongan Shopee.
                    </p>
                  </div>

                  <Button type="submit" loading={calcQuery.isFetching} className="w-full">
                    {calcQuery.isFetching ? 'Menghitung...' : 'Hitung Rekomendasi Harga'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6 lg:col-span-7">
            {calcQuery.isFetching && rec && (
              <div className="flex justify-end">
                <InlineFetchingBadge label="Menghitung ulang simulasi..." />
              </div>
            )}

            {(isLoading || (calcQuery.isLoading && !rec)) && (
              <LoadingState label="Memuat data &amp; menghitung rekomendasi harga..." />
            )}

            {calcQuery.isError && (
              <div role="alert" className="rounded-xl border border-rose-500/30 bg-tone-danger-bg p-4 text-sm text-tone-danger-ink">
                {(calcQuery.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                  'Kombinasi persentase potongan Shopee + target profit tidak valid (melebihi 100%).'}
              </div>
            )}

            {rec && selectedVariant && activeCalcInput && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Card>
                    <CardContent>
                      <p className="text-xs font-medium text-ink-muted">Harga Impas (BEP)</p>
                      <p className="mt-1 text-xl font-bold text-ink">{formatRupiah(rec.break_even_price)}</p>
                      <p className="mt-1 text-xs text-ink-muted">Titik minimal agar tidak rugi</p>
                    </CardContent>
                  </Card>

                  <Card className="border-emerald-500/40 bg-accent-soft">
                    <CardContent>
                      <p className="text-xs font-semibold text-accent-ink">Rekomendasi Harga Jual</p>
                      <p className="mt-1 text-2xl font-bold text-accent-ink">{formatRupiah(rec.recommended_price)}</p>
                      <p className="mt-1 text-xs text-accent-ink opacity-90">
                        Profit {formatRupiah(rec.simulation.estimated_net_profit)} ({rec.simulation.net_margin_percent}%)
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader
                    title="Rincian Simulasi per 1 Unit Terjual"
                    subtitle={`HPP Total: ${formatRupiah(rec.unit_hpp)} • Skema Potongan Shopee: ${rec.fee_percent_rate}% + ${formatRupiah(rec.fixed_fee_per_order)}`}
                  />
                  <CardContent>
                    <dl className="divide-y divide-line text-sm">
                      <div className="flex justify-between py-2.5">
                        <dt className="text-ink-muted">Harga Jual Rekomendasi</dt>
                        <dd className="font-semibold text-ink">{formatRupiah(rec.simulation.selling_price)}</dd>
                      </div>
                      <div className="flex justify-between py-2.5">
                        <dt className="text-ink-muted">Potongan Persentase Shopee ({rec.fee_percent_rate}%)</dt>
                        <dd className="text-tone-danger-ink">-{formatRupiah(rec.simulation.shopee_percent_deduction)}</dd>
                      </div>
                      <div className="flex justify-between py-2.5">
                        <dt className="text-ink-muted">Biaya Proses Pesanan</dt>
                        <dd className="text-tone-danger-ink">-{formatRupiah(rec.simulation.fixed_fee_deduction)}</dd>
                      </div>
                      <div className="flex justify-between py-2.5">
                        <dt className="text-ink-muted">Estimasi Pencairan Bersih (Escrow)</dt>
                        <dd className="font-semibold text-ink">{formatRupiah(rec.simulation.estimated_escrow)}</dd>
                      </div>
                      <div className="flex justify-between py-2.5">
                        <dt className="text-ink-muted">Total HPP (Modal + Packing)</dt>
                        <dd className="text-ink-muted">-{formatRupiah(rec.simulation.unit_hpp)}</dd>
                      </div>
                      <div className="flex justify-between pt-3 text-base">
                        <dt className="font-semibold text-ink">Estimasi Profit Bersih per Unit</dt>
                        <dd className="font-bold text-tone-success-ink">
                          {formatRupiah(rec.simulation.estimated_net_profit)} ({rec.simulation.net_margin_percent}%)
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 space-y-3 border-t border-line pt-4">
                      <div className="rounded-lg border border-line bg-subtle p-3 text-xs text-ink-muted">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-ink">
                            Produk Target: {selectedVariant.product?.item_name} — {selectedVariant.variant_name}
                          </span>
                          {selectedStatusMeta && <Badge tone={selectedStatusMeta.tone}>{selectedStatusMeta.label}</Badge>}
                        </div>
                        <p className="mt-1">
                          Akan diterapkan ke Produk &amp; HPP: Harga{' '}
                          <strong className="text-ink">{formatRupiah(rec.recommended_price)}</strong> (sebelumnya{' '}
                          {formatRupiah(selectedVariant.original_price)}), Modal{' '}
                          <strong className="text-ink">{formatRupiah(Number(activeCalcInput.hppAmount))}</strong>, Packing{' '}
                          <strong className="text-ink">{formatRupiah(Number(activeCalcInput.packagingCost))}</strong>, Target Profit{' '}
                          <strong className="text-ink">{targetMarginForProduct}%</strong>.
                        </p>
                      </div>

                      {isDirty && (
                        <div className="rounded-lg border border-sky-500/30 bg-tone-info-bg px-3 py-2 text-xs text-tone-info-ink">
                          Parameter perhitungan berubah. Klik <strong>Hitung Rekomendasi Harga</strong> dulu agar hasil terbaru siap
                          disesuaikan.
                        </div>
                      )}

                      <Button
                        type="button"
                        onClick={() => applyPricing.mutate()}
                        loading={applyPricing.isPending}
                        disabled={isDirty || calcQuery.isFetching || rec.recommended_price < 100}
                        className="w-full"
                      >
                        {!applyPricing.isPending && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                        <span>
                          {applyPricing.isPending
                            ? 'Menyesuaikan Harga & HPP ke Produk...'
                            : 'Sesuaikan Harga & HPP ke Produk'}
                        </span>
                      </Button>

                      <div aria-live="polite">
                        {applyFeedback && (
                          <div
                            className={`rounded-lg border px-3 py-2.5 text-xs ${
                              applyFeedback.type === 'ok'
                                ? 'border-emerald-500/30 bg-tone-success-bg text-tone-success-ink'
                                : 'border-rose-500/30 bg-tone-danger-bg text-tone-danger-ink'
                            }`}
                          >
                            {applyFeedback.text}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      )}

      {feeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Atur Skema Potongan Shopee"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto">
            <CardHeader
              title="Skema Potongan Shopee"
              subtitle="Isi sesuai biaya dasar dan program Shopee yang aktif di toko/produk Anda (awal 0)"
            />
            <CardContent>
              <form onSubmit={handleFeeModalSubmit} className="space-y-5">
                <ShopeeFeeSchemaFields draft={feeDraft} onChange={setFeeDraft} idPrefix="calc-fee-modal" />

                {saveFeeSchema.isError && (
                  <div role="alert" className="rounded-lg border border-rose-500/30 bg-tone-danger-bg px-3 py-2 text-xs text-tone-danger-ink">
                    {(saveFeeSchema.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                      'Gagal menyimpan skema potongan Shopee.'}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setFeeDraft(createEmptyFeeSchemaDraft())}
                    className="text-xs"
                  >
                    Reset ke 0
                  </Button>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setFeeModalOpen(false)}>
                      Batal
                    </Button>
                    <Button type="submit" loading={saveFeeSchema.isPending}>
                      {saveFeeSchema.isPending ? 'Menyimpan...' : 'Simpan & Hitung Ulang'}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
