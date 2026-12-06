import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { HppDataTab } from '@/components/pricing/HppDataTab';
import { ShopeeFeeSchemaFields } from '@/components/pricing/ShopeeFeeSchemaFields';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { ConfirmActionModal } from '@/components/ui/ConfirmActionModal';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { api } from '@/lib/api';
import {
  loadCalculatorDrafts,
  saveCalculatorDraft,
  type CalculatorDraftInputs,
} from '@/lib/calculatorDrafts';
import { formatRupiah } from '@/lib/format';
import { loadPricingViewState, updatePricingViewState, type PricingTabId } from '@/lib/pricingViewState';
import { getProductStatusMeta } from '@/lib/productStatus';
import {
  createEmptyFeeSchemaDraft,
  draftToFeePayload,
  feeConfigToDraft,
  hasNonZeroFeeSchema,
  type FeeSchemaDraft,
} from '@/lib/shopeeFeeSchema';
import type { ProductVariant, ShopFeeConfig } from '@/types/api';

interface PricingCalculatorData {
  fee_configs: ShopFeeConfig[];
  variants: ProductVariant[];
}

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

interface CalcSnapshot extends CalculatorDraftInputs {
  feeSignature: string;
  nonce: number;
}

const ZERO_DRAFT: CalculatorDraftInputs = {
  variantId: '',
  hppAmount: '0',
  packagingCost: '0',
  targetPercent: '0',
};

function buildVariantDraft(variant: ProductVariant): CalculatorDraftInputs {
  return {
    variantId: String(variant.id),
    hppAmount: String(variant.hpp_amount),
    packagingCost: String(variant.packaging_cost),
    targetPercent: String(variant.target_margin_percent),
  };
}

export function PricingCalculatorPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<PricingTabId>(() => loadPricingViewState().activeTab);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [draft, setDraft] = useState<CalculatorDraftInputs>(ZERO_DRAFT);
  const [draftsByVariantId, setDraftsByVariantId] = useState<Record<string, CalculatorDraftInputs>>(loadCalculatorDrafts);
  const [submittedCalc, setSubmittedCalc] = useState<CalcSnapshot | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [zeroFeeConfirmOpen, setZeroFeeConfirmOpen] = useState(false);
  const [applyConfirmOpen, setApplyConfirmOpen] = useState(false);
  const [feeDraft, setFeeDraft] = useState<FeeSchemaDraft>(createEmptyFeeSchemaDraft);

  const { data, isLoading } = useQuery({
    queryKey: ['pricing-calculator'],
    queryFn: async () => (await api.get<PricingCalculatorData>('/api/pricing-calculator')).data,
  });

  const variants = data?.variants ?? [];
  const selectedVariant = selectedVariantId
    ? variants.find((item) => String(item.id) === selectedVariantId)
    : undefined;

  const currentFeeSignature = JSON.stringify(selectedVariant?.shopee_fee_schema ?? null);

  const isDirty = Boolean(
    submittedCalc &&
      (draft.variantId !== submittedCalc.variantId ||
        draft.hppAmount !== submittedCalc.hppAmount ||
        draft.packagingCost !== submittedCalc.packagingCost ||
        draft.targetPercent !== submittedCalc.targetPercent ||
        currentFeeSignature !== submittedCalc.feeSignature),
  );

  const updateDraft = (patch: Partial<Omit<CalculatorDraftInputs, 'variantId'>>) => {
    setApplyFeedback(null);
    const next = { ...draft, ...patch };
    setDraft(next);
    if (selectedVariantId) {
      setDraftsByVariantId(saveCalculatorDraft(selectedVariantId, next));
    }
  };

  const replaceCachedVariant = (updatedVariant: ProductVariant) => {
    queryClient.setQueryData<PricingCalculatorData>(['pricing-calculator'], (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        variants: prev.variants.map((item) =>
          item.id === updatedVariant.id ? { ...item, ...updatedVariant } : item,
        ),
      };
    });
  };

  const calcQuery = useQuery({
    queryKey: [
      'pricing-calc-result',
      submittedCalc?.variantId,
      submittedCalc?.feeSignature,
      submittedCalc?.hppAmount,
      submittedCalc?.packagingCost,
      submittedCalc?.targetPercent,
      submittedCalc?.nonce,
    ],
    enabled: Boolean(submittedCalc && submittedCalc.variantId !== ''),
    queryFn: async () => {
      if (!submittedCalc) {
        throw new Error('Parameter kalkulator belum tersedia.');
      }
      const res = await api.post<CalculationResult>('/api/pricing-calculator/calculate', {
        variant_id: Number(submittedCalc.variantId),
        hpp_amount: Number(submittedCalc.hppAmount),
        packaging_cost: Number(submittedCalc.packagingCost),
        target_margin_percent: Number(submittedCalc.targetPercent),
      });
      queryClient.setQueryData<PricingCalculatorData>(['pricing-calculator'], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          variants: prev.variants.map((item) =>
            String(item.id) === submittedCalc.variantId
              ? { ...item, target_margin_percent: res.data.recommendation.target_percent }
              : item,
          ),
        };
      });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator-table'] });
      return res.data;
    },
  });

  const syncProducts = useMutation({
    mutationFn: async () => (await api.post<{ message: string }>('/api/products/sync')).data,
    onSuccess: (res) => {
      setApplyFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator-table'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal sinkron produk dari Shopee.';
      setApplyFeedback({ type: 'err', text: msg });
    },
  });

  const saveFeeSchema = useMutation({
    mutationFn: async () => {
      if (!selectedVariant) {
        throw new Error('Pilih produk terlebih dahulu sebelum menyimpan skema potongan Shopee.');
      }
      const payload = draftToFeePayload(feeDraft);
      return (
        await api.patch<{ message: string; variant: ProductVariant }>(
          `/api/variants/${selectedVariant.id}/fee-schema`,
          {
            commission_rate: payload.commission_rate,
            fixed_fee_per_order: payload.fixed_fee_per_order,
            program_fees: payload.program_fees,
          },
        )
      ).data;
    },
    onSuccess: (res) => {
      replaceCachedVariant(res.variant);
      setFeeModalOpen(false);
      setApplyFeedback({ type: 'ok', text: res.message });

      if (submittedCalc && String(res.variant.id) === submittedCalc.variantId) {
        setSubmittedCalc({
          ...draft,
          feeSignature: JSON.stringify(res.variant.shopee_fee_schema ?? null),
          nonce: submittedCalc.nonce + 1,
        });
      }

      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator-table'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menyimpan skema potongan Shopee.';
      setApplyFeedback({ type: 'err', text: msg });
    },
  });

  const rec = submittedCalc ? calcQuery.data?.recommendation : undefined;

  const targetMarginForProduct = (() => {
    if (!submittedCalc) return 0;
    return Math.min(90, Math.max(0, Number(Number(submittedCalc.targetPercent || 0).toFixed(2))));
  })();

  const applyPricing = useMutation({
    mutationFn: async () => {
      if (!selectedVariant || !rec || !submittedCalc) {
        throw new Error('Hasil perhitungan belum siap diterapkan.');
      }
      const res = await api.patch<{ message: string; variant: ProductVariant }>(`/api/variants/${selectedVariant.id}/pricing`, {
        original_price: rec.recommended_price,
        hpp_amount: Number(submittedCalc.hppAmount),
        packaging_cost: Number(submittedCalc.packagingCost),
        target_margin_percent: targetMarginForProduct,
        note: `Penyesuaian harga (${formatRupiah(rec.recommended_price)}) & HPP dari Kalkulator`,
      });
      return res.data;
    },
    onSuccess: (res) => {
      replaceCachedVariant(res.variant);
      setApplyFeedback({ type: 'ok', text: res.message });
      const syncedDraft = buildVariantDraft(res.variant);
      setDraft(syncedDraft);
      setDraftsByVariantId(saveCalculatorDraft(syncedDraft.variantId, syncedDraft));
      setSubmittedCalc({
        ...syncedDraft,
        feeSignature: JSON.stringify(res.variant.shopee_fee_schema ?? null),
        nonce: (submittedCalc?.nonce ?? 0) + 1,
      });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator-table'] });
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
    setSubmittedCalc(null);

    if (!id) {
      setDraft(ZERO_DRAFT);
      return;
    }

    const savedSessionDraft = draftsByVariantId[id];
    if (savedSessionDraft) {
      setDraft(savedSessionDraft);
      return;
    }

    const v = variants.find((item) => String(item.id) === id);
    setDraft(v ? buildVariantDraft(v) : ZERO_DRAFT);
  };

  const executeCalculation = (feeSchemaOverride?: ProductVariant['shopee_fee_schema']) => {
    if (!selectedVariant) return;
    setApplyFeedback(null);
    setSubmittedCalc({
      ...draft,
      feeSignature: JSON.stringify(
        feeSchemaOverride !== undefined ? feeSchemaOverride : (selectedVariant.shopee_fee_schema ?? null),
      ),
      nonce: (submittedCalc?.nonce ?? 0) + 1,
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedVariant) return;

    if (!hasNonZeroFeeSchema(selectedVariant.shopee_fee_schema)) {
      setZeroFeeConfirmOpen(true);
      return;
    }

    executeCalculation();
  };

  const handleConfirmZeroFeeProceed = () => {
    setZeroFeeConfirmOpen(false);
    executeCalculation();
  };

  const handleZeroFeeOpenSchema = () => {
    setZeroFeeConfirmOpen(false);
    handleOpenFeeModal();
  };

  const handleOpenFeeModal = () => {
    setFeeDraft(selectedVariant ? feeConfigToDraft(selectedVariant.shopee_fee_schema) : createEmptyFeeSchemaDraft());
    setFeeModalOpen(true);
  };

  const handleFeeModalSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedVariant) return;
    saveFeeSchema.mutate();
  };

  const handleTabChange = (nextTab: PricingTabId) => {
    setActiveTab(nextTab);
    updatePricingViewState((prev) => ({ ...prev, activeTab: nextTab }));
  };

  return (
    <AppLayout
      title="Perhitungan HPP"
      subtitle="Simulasi harga jual Shopee serta kelola data HPP produk, modal tertahan, dan target profit"
      actions={
        <Button variant="outline" onClick={() => syncProducts.mutate()} loading={syncProducts.isPending}>
          {!syncProducts.isPending && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
          <span>Sync Produk Shopee</span>
        </Button>
      }
    >
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Menu Perhitungan HPP">
        <button
          id="tab-simulator"
          type="button"
          role="tab"
          aria-selected={activeTab === 'simulator'}
          aria-controls="panel-simulator"
          onClick={() => handleTabChange('simulator')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'simulator'
              ? 'bg-emerald-700 text-white'
              : 'bg-subtle text-ink-muted hover:bg-hover hover:text-ink'
          }`}
        >
          Simulasi Perhitungan HPP
        </button>
        <button
          id="tab-hpp-table"
          type="button"
          role="tab"
          aria-selected={activeTab === 'hpp_table'}
          aria-controls="panel-hpp-table"
          onClick={() => handleTabChange('hpp_table')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'hpp_table'
              ? 'bg-emerald-700 text-white'
              : 'bg-subtle text-ink-muted hover:bg-hover hover:text-ink'
          }`}
        >
          Data HPP Produk
        </button>
      </div>

      {activeTab === 'hpp_table' ? (
        <HppDataTab />
      ) : (
        <div id="panel-simulator" role="tabpanel" aria-labelledby="tab-simulator">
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
            <CardHeader title="SIMULASI PERHITUNGAN HPP" className="justify-center text-center uppercase" />
            <CardContent>
              {isLoading ? (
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
                      value={selectedVariantId}
                      onChange={(e) => handleVariantPick(e.target.value)}
                      className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                    >
                      <option value="">-- Pilih Produk dari Akun Shopee --</option>
                      {variants.map((v) => {
                        const statusLabel = getProductStatusMeta(v.product?.status).label;
                        return (
                          <option key={v.id} value={v.id}>
                            {v.product?.item_name} — {v.variant_name} ({v.sku || 'Tanpa SKU'}) • {statusLabel}
                          </option>
                        );
                      })}
                    </select>

                    {selectedVariant && (
                      <div className="mt-2 rounded-lg border border-line bg-subtle px-3 py-2 text-xs text-ink-muted">
                        Harga saat ini: <strong className="text-ink">{formatRupiah(selectedVariant.current_price)}</strong>
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-line bg-subtle p-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-ink-muted">
                          untuk menentukan skema potongan shopee buka link berikut:
                        </p>
                        <a
                          href="https://seller.shopee.co.id/edu/category?sub_cat_id=271"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 block break-all text-xs font-medium text-emerald-600 underline hover:text-emerald-500"
                        >
                          https://seller.shopee.co.id/edu/category?sub_cat_id=271
                        </a>
                      </div>
                      <Button type="button" variant="outline" onClick={handleOpenFeeModal} className="shrink-0">
                        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                        <span>Skema Potongan Shopee</span>
                      </Button>
                    </div>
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
                        value={draft.hppAmount}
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
                        value={draft.packagingCost}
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
                      value={draft.targetPercent}
                      onChange={(e) => updateDraft({ targetPercent: e.target.value })}
                      className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                    />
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

            {submittedCalc && calcQuery.isLoading && !rec && (
              <LoadingState label="Menghitung rekomendasi harga..." />
            )}

            {submittedCalc && calcQuery.isError && (
              <div role="alert" className="rounded-xl border border-rose-500/30 bg-tone-danger-bg p-4 text-sm text-tone-danger-ink">
                {(calcQuery.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                  'Kombinasi persentase potongan Shopee + target profit tidak valid (melebihi 100%).'}
              </div>
            )}

            {!submittedCalc && !isLoading && (
              <Card>
                <CardHeader
                  title="Hasil Perhitungan Harga Jual"
                  subtitle="Pilih produk dari akun Shopee, sesuaikan modal/packing/target profit dan Skema Potongan Shopee bila perlu, lalu klik Hitung Rekomendasi Harga."
                />
                <CardContent>
                  <p className="text-sm text-ink-muted">
                    {selectedVariant
                      ? `Produk dipilih: ${selectedVariant.product?.item_name} — ${selectedVariant.variant_name}. Klik "Hitung Rekomendasi Harga" untuk melihat hasil.`
                      : 'Belum ada produk dipilih. Silakan pilih produk dari dropdown sebelah kiri.'}
                  </p>
                </CardContent>
              </Card>
            )}

            {rec && selectedVariant && submittedCalc && (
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
                  <CardHeader title="RINCIAN SIMULASI PRODUK TERJUAL" className="justify-center text-center uppercase" />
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
                      {isDirty && (
                        <div className="rounded-lg border border-sky-500/30 bg-tone-info-bg px-3 py-2 text-xs text-tone-info-ink">
                          Parameter perhitungan berubah. Klik <strong>Hitung Rekomendasi Harga</strong> dulu agar hasil terbaru siap
                          disesuaikan.
                        </div>
                      )}

                      <Button
                        type="button"
                        onClick={() => setApplyConfirmOpen(true)}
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
            <CardHeader title="Skema Potongan Shopee" />
            <CardContent>
              <form onSubmit={handleFeeModalSubmit} className="space-y-5">
                {!selectedVariant && (
                  <div className="rounded-lg border border-sky-500/30 bg-tone-info-bg px-3 py-2 text-xs text-tone-info-ink">
                    Pilih produk dari akun Shopee di form kalkulator terlebih dahulu untuk menyimpan Skema Potongan Shopee khusus
                    produk tersebut.
                  </div>
                )}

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
                    <Button type="submit" loading={saveFeeSchema.isPending} disabled={!selectedVariant}>
                      {saveFeeSchema.isPending
                        ? 'Menyimpan...'
                        : submittedCalc
                          ? 'Simpan & Hitung Ulang'
                          : 'Simpan Skema Potongan Shopee'}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {zeroFeeConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Skema Potongan Shopee"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <Card className="w-full max-w-md border-amber-500/40">
            <CardContent className="space-y-4 text-sm text-ink">
              <p>
                Anda belum menentukan <strong>Skema Potongan Shopee</strong> (saat ini seluruh nilainya masih <code>0</code>).
              </p>
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-tone-warning-bg p-3 text-xs text-tone-warning-ink">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <strong>Peringatan:</strong> Jika belum menentukan skema potongan Shopee,{' '}
                  <strong>hasil perhitungan ini tidak akan valid jika digunakan untuk menjual di Shopee</strong> karena biaya
                  administrasi, biaya proses pesanan, dan biaya program layanan Shopee belum ikut terhitung.
                </div>
              </div>
              <p className="text-xs text-ink-muted">Apakah Anda yakin ingin melanjutkan perhitungan harga sekarang?</p>
              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <Button type="button" variant="outline" onClick={handleZeroFeeOpenSchema}>
                  Tidak
                </Button>
                <Button type="button" onClick={handleConfirmZeroFeeProceed}>
                  Yakin
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      <ConfirmActionModal
        open={Boolean(applyConfirmOpen && rec && selectedVariant)}
        ariaLabel="Konfirmasi Penyesuaian Harga Produk"
        message={
          <>
            Jika Anda melanjutkan proses ini maka <strong>harga di akun Shopee Anda akan berubah</strong>.
          </>
        }
        details={
          rec &&
          selectedVariant && (
            <>
              Produk target:{' '}
              <strong className="text-ink">
                {selectedVariant.product?.item_name} — {selectedVariant.variant_name}
              </strong>{' '}
              (Rekomendasi Harga Jual: <strong className="text-ink">{formatRupiah(rec.recommended_price)}</strong>)
            </>
          )
        }
        onCancel={() => setApplyConfirmOpen(false)}
        onConfirm={() => {
          setApplyConfirmOpen(false);
          applyPricing.mutate();
        }}
      />
    </AppLayout>
  );
}
