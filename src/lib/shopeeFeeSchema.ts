import type { ProgramFeeItem, ShopFeeConfig } from '@/types/api';

export interface ProgramFeeDraft {
  key: string;
  label: string;
  enabled: boolean;
  rate: string;
}

export interface FeeSchemaDraft {
  commissionRate: string;
  fixedFeePerOrder: string;
  programFees: ProgramFeeDraft[];
}

export const SHOPEE_PROGRAM_DEFINITIONS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'gratis_ongkir_xtra', label: 'Gratis Ongkir XTRA' },
  { key: 'promo_xtra', label: 'Promo XTRA / Promo XTRA+' },
  { key: 'live_video_xtra', label: 'Shopee Live XTRA / Video XTRA' },
  { key: 'spaylater_xtra', label: 'SPayLater XTRA 0%' },
  { key: 'preorder', label: 'Produk Pre-Order' },
];

/** Create a zero-initialized Shopee fee schema draft. */
export function createEmptyFeeSchemaDraft(): FeeSchemaDraft {
  return {
    commissionRate: '0',
    fixedFeePerOrder: '0',
    programFees: SHOPEE_PROGRAM_DEFINITIONS.map((def) => ({
      key: def.key,
      label: def.label,
      enabled: false,
      rate: '0',
    })),
  };
}

export interface ShopeeFeeSchemaSnapshot {
  commission_rate: number;
  service_fee_rate: number;
  transaction_fee_rate?: number;
  ads_buffer_rate?: number;
  fixed_fee_per_order: number;
  program_fees?: ProgramFeeItem[];
}

/** Convert an API ShopFeeConfig or per-variant schema record into an editable form draft. */
export function feeConfigToDraft(config?: ShopFeeConfig | ShopeeFeeSchemaSnapshot | null): FeeSchemaDraft {
  if (!config) {
    return createEmptyFeeSchemaDraft();
  }

  const storedMap = new Map<string, ProgramFeeItem>(
    (config.program_fees ?? []).map((item) => [item.key, item]),
  );

  return {
    commissionRate: String(config.commission_rate ?? 0),
    fixedFeePerOrder: String(config.fixed_fee_per_order ?? 0),
    programFees: SHOPEE_PROGRAM_DEFINITIONS.map((def) => {
      const existing = storedMap.get(def.key);
      return {
        key: def.key,
        label: def.label,
        enabled: Boolean(existing?.enabled),
        rate: String(existing?.rate ?? 0),
      };
    }),
  };
}

/** Compute total percent deduction and fixed fee from a draft. */
export function computeDraftTotals(draft: FeeSchemaDraft): {
  percentTotal: number;
  fixedTotal: number;
  activePrograms: Array<{ label: string; rate: number }>;
} {
  const adminPercent = Math.max(0, Number(draft.commissionRate || 0));
  const fixedTotal = Math.max(0, Number(draft.fixedFeePerOrder || 0));
  const activePrograms = draft.programFees
    .map((item) => ({
      label: item.label,
      rate: Math.max(0, Number(item.rate || 0)),
    }))
    .filter((item) => item.rate > 0);

  const programSum = activePrograms.reduce((acc, item) => acc + item.rate, 0);

  return {
    percentTotal: Number((adminPercent + programSum).toFixed(4)),
    fixedTotal,
    activePrograms,
  };
}

/** Build the API payload from a Shopee fee schema draft. */
export function draftToFeePayload(draft: FeeSchemaDraft, config?: ShopFeeConfig | null) {
  return {
    name: config?.name || 'Skema Potongan Shopee',
    is_default: true,
    commission_rate: Math.max(0, Number(draft.commissionRate || 0)),
    fixed_fee_per_order: Math.max(0, Number(draft.fixedFeePerOrder || 0)),
    program_fees: draft.programFees.map((item) => {
      const rate = Math.max(0, Number(item.rate || 0));
      return {
        key: item.key,
        label: item.label,
        enabled: rate > 0,
        rate,
      };
    }),
  };
}

/** Return true if any fee rate or fixed order fee in a schema is greater than 0. */
export function hasNonZeroFeeSchema(config?: ShopFeeConfig | ShopeeFeeSchemaSnapshot | null): boolean {
  if (!config) return false;
  const { percentTotal, fixedTotal } = computeDraftTotals(feeConfigToDraft(config));
  return (
    percentTotal > 0 ||
    fixedTotal > 0 ||
    Number(config.service_fee_rate || 0) > 0 ||
    Number(config.transaction_fee_rate || 0) > 0
  );
}
