export interface CalculatorDraftInputs {
  variantId: string;
  hppAmount: string;
  packagingCost: string;
  targetPercent: string;
}

const STORAGE_KEY = 'gf_pricing_calc_drafts_v1';

/** Read per-variant calculator drafts stored in browser sessionStorage. */
export function loadCalculatorDrafts(): Record<string, CalculatorDraftInputs> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CalculatorDraftInputs>) : {};
  } catch {
    return {};
  }
}

/** Save or update a single variant's calculator draft in sessionStorage. */
export function saveCalculatorDraft(variantId: string, draft: CalculatorDraftInputs): Record<string, CalculatorDraftInputs> {
  const current = loadCalculatorDrafts();
  const next = { ...current, [variantId]: draft };
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return next;
}

/** Remove one variant's cached calculator draft (e.g. after editing HPP in Produk & HPP). */
export function clearCalculatorDraftForVariant(variantId: string): void {
  const current = loadCalculatorDrafts();
  if (!(variantId in current)) return;
  const { [variantId]: _removed, ...rest } = current;
  void _removed;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
    } catch {
      // Ignore storage errors cleanly
    }
  }
}

/** Remove all cached calculator drafts (e.g. on logout or session invalidation). */
export function clearAllCalculatorDrafts(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}
