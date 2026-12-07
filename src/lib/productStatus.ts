export interface ProductStatusMeta {
  label: string;
  tone: 'success' | 'warning' | 'neutral' | 'danger';
}

const PRODUCT_STATUS_MAP: Record<string, ProductStatusMeta> = {
  NORMAL: { label: 'Normal', tone: 'success' },
  UNLIST: { label: 'Sedang Diarsipkan', tone: 'warning' },
  SOLDOUT: { label: 'Stok Habis', tone: 'neutral' },
  BANNED: { label: 'Diblokir Shopee', tone: 'danger' },
  DELETED: { label: 'Dihapus', tone: 'danger' },
};

/** Resolve a localized display label and badge tone for Shopee product status codes. */
export function getProductStatusMeta(status?: string | null): ProductStatusMeta {
  const normalized = (status || 'NORMAL').toUpperCase();
  return PRODUCT_STATUS_MAP[normalized] ?? { label: normalized, tone: 'neutral' };
}

/** Resolve a warning badge meta when a variant stock is out of stock (0) or below threshold (1..threshold). */
export function getProductStockAlertMeta(stock: number, lowStockThreshold = 5): ProductStatusMeta | null {
  if (stock <= 0) {
    return { label: 'Habis', tone: 'danger' };
  }
  if (stock <= lowStockThreshold) {
    return { label: 'Menipis', tone: 'warning' };
  }
  return null;
}
