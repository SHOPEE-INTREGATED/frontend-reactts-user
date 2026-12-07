import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const BRAND_LOGO_STORAGE_KEY = 'gf_brand_logo_v1';
const BRAND_SHOP_NAME_STORAGE_KEY = 'gf_brand_shop_name_v1';
export const DEFAULT_BRAND_NAME = 'Gesi Fresh';
export const BRAND_LOGO_QUERY_KEY = ['brand-logo'] as const;
export const MAX_BRAND_LOGO_FILE_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_IMAGE_EXTENSION_RE = /\.(png|jpe?g|webp|gif)$/i;
const VALID_LOGO_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export interface BrandProfileData {
  brandLogo: string | null;
  shopName: string | null;
}

interface BrandLogoApiResponse {
  brand_logo?: string | null;
  shop_name?: string | null;
}

/** Check whether a value is a safe raster data URL accepted for the brand logo. */
export function isValidBrandLogoDataUrl(value: unknown): value is string {
  return typeof value === 'string' && VALID_LOGO_DATA_URL_RE.test(value);
}

/** Normalize the active Shopee shop name for top-left brand display. */
export function resolveBrandDisplayName(shopName?: string | null): string {
  const trimmed = typeof shopName === 'string' ? shopName.trim() : '';
  return trimmed !== '' ? trimmed : DEFAULT_BRAND_NAME;
}

/** Derive 2-letter uppercase fallback initials from the active shop name. */
export function deriveBrandInitials(shopName?: string | null): string {
  const tokens = resolveBrandDisplayName(shopName)
    .split(/[\s\-_./|]+/)
    .map((part) => part.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''))
    .filter((part) => part.length > 0);

  if (tokens.length >= 2) {
    return `${tokens[0][0]}${tokens[1][0]}`.toUpperCase();
  }
  if (tokens.length === 1 && tokens[0].length >= 2) {
    return tokens[0].slice(0, 2).toUpperCase();
  }
  if (tokens.length === 1) {
    return tokens[0][0].toUpperCase();
  }
  return 'GF';
}

/** Format login page brand title without duplicating the word Shopee. */
export function formatLoginBrandTitle(shopName?: string | null): string {
  const name = resolveBrandDisplayName(shopName);
  return /shopee/i.test(name) ? name : `${name} Shopee`;
}

/** Read a cached brand logo data URL from localStorage if valid. */
export function readCachedBrandLogo(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BRAND_LOGO_STORAGE_KEY);
    return isValidBrandLogoDataUrl(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Read the cached Shopee shop name from localStorage if present. */
export function readCachedShopName(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BRAND_SHOP_NAME_STORAGE_KEY);
    return raw && raw.trim() !== '' ? raw.trim() : null;
  } catch {
    return null;
  }
}

/** Persist or clear the cached brand logo data URL in localStorage. */
export function writeCachedBrandLogo(logo: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (isValidBrandLogoDataUrl(logo)) {
      window.localStorage.setItem(BRAND_LOGO_STORAGE_KEY, logo);
    } else {
      window.localStorage.removeItem(BRAND_LOGO_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-browsing errors cleanly
  }
}

/** Persist or clear the cached Shopee shop name in localStorage. */
export function writeCachedShopName(shopName: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = typeof shopName === 'string' ? shopName.trim() : '';
    if (trimmed !== '') {
      window.localStorage.setItem(BRAND_SHOP_NAME_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(BRAND_SHOP_NAME_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-browsing errors cleanly
  }
}

function normalizeBrandProfile(payload: BrandLogoApiResponse, fallbackShopName: string | null = null): BrandProfileData {
  const brandLogo = isValidBrandLogoDataUrl(payload.brand_logo) ? payload.brand_logo : null;
  const rawName = typeof payload.shop_name === 'string' && payload.shop_name.trim() !== '' ? payload.shop_name.trim() : null;
  return {
    brandLogo,
    shopName: rawName ?? fallbackShopName,
  };
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File bukan gambar yang valid atau rusak.'));
    img.src = objectUrl;
  });
}

/** Validate, center-crop to square, and encode a user image as a crisp <=256px WebP/PNG data URL. */
export async function prepareBrandLogoDataUrl(file: File): Promise<string> {
  if (file.size <= 0) {
    throw new Error('File gambar kosong atau tidak dapat dibaca.');
  }

  if (file.size > MAX_BRAND_LOGO_FILE_BYTES) {
    throw new Error('Ukuran file foto maksimal 5 MB.');
  }

  const mime = file.type.toLowerCase();
  const hasAllowedType = mime !== '' ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : ALLOWED_IMAGE_EXTENSION_RE.test(file.name);
  if (!hasAllowedType) {
    throw new Error('Format foto harus JPG, PNG, WebP, atau GIF.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (width <= 0 || height <= 0) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const cropSide = Math.min(width, height);
    const sourceX = Math.floor((width - cropSide) / 2);
    const sourceY = Math.floor((height - cropSide) / 2);
    const targetSize = Math.min(256, Math.max(cropSide, 64));

    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar kanvas.');
    }

    ctx.clearRect(0, 0, targetSize, targetSize);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sourceX, sourceY, cropSide, cropSide, 0, 0, targetSize, targetSize);

    const webpDataUrl = canvas.toDataURL('image/webp', 0.9);
    const candidate =
      webpDataUrl.startsWith('data:image/webp;base64,') && webpDataUrl.length < 650000
        ? webpDataUrl
        : canvas.toDataURL('image/png');

    if (!isValidBrandLogoDataUrl(candidate)) {
      throw new Error('Gagal mengonversi gambar. Silakan coba file foto lain.');
    }

    return candidate;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Extract the clearest user-facing error message from an upload/reset failure. */
export function extractLogoErrorMessage(err: unknown): string {
  const axiosErr = err as {
    response?: {
      data?: {
        message?: string;
        errors?: { logo_data_url?: string[] };
      };
    };
  };
  const fieldMsg = axiosErr?.response?.data?.errors?.logo_data_url?.[0];
  if (fieldMsg) return fieldMsg;
  if (axiosErr?.response?.data?.message) return axiosErr.response.data.message;
  if (err instanceof Error && err.message) return err.message;
  return 'Gagal memproses foto logo. Silakan coba lagi.';
}

/** Shared hook syncing the custom brand logo & active Shopee shop name across UI slots, backend DB, and local cache. */
export function useBrandLogo(enabled = true) {
  const queryClient = useQueryClient();

  const logoQuery = useQuery({
    queryKey: BRAND_LOGO_QUERY_KEY,
    enabled,
    staleTime: 5 * 60 * 1000,
    initialData: (): BrandProfileData => ({
      brandLogo: readCachedBrandLogo(),
      shopName: readCachedShopName(),
    }),
    initialDataUpdatedAt: 0,
    queryFn: async () => {
      const res = await api.get<BrandLogoApiResponse>('/api/shopee/logo');
      const next = normalizeBrandProfile(res.data);
      writeCachedBrandLogo(next.brandLogo);
      writeCachedShopName(next.shopName);
      return next;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const dataUrl = await prepareBrandLogoDataUrl(file);
      const res = await api.post<BrandLogoApiResponse>('/api/shopee/logo', {
        logo_data_url: dataUrl,
      });
      const current = queryClient.getQueryData<BrandProfileData>(BRAND_LOGO_QUERY_KEY);
      return normalizeBrandProfile({ ...res.data, brand_logo: res.data.brand_logo ?? dataUrl }, current?.shopName ?? null);
    },
    onSuccess: (nextProfile) => {
      writeCachedBrandLogo(nextProfile.brandLogo);
      writeCachedShopName(nextProfile.shopName);
      queryClient.setQueryData(BRAND_LOGO_QUERY_KEY, nextProfile);
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const res = await api.delete<BrandLogoApiResponse>('/api/shopee/logo');
      const current = queryClient.getQueryData<BrandProfileData>(BRAND_LOGO_QUERY_KEY);
      return normalizeBrandProfile({ ...res.data, brand_logo: null }, current?.shopName ?? null);
    },
    onSuccess: (nextProfile) => {
      writeCachedBrandLogo(null);
      writeCachedShopName(nextProfile.shopName);
      queryClient.setQueryData(BRAND_LOGO_QUERY_KEY, nextProfile);
    },
  });

  const profile = logoQuery.data ?? { brandLogo: null, shopName: null };

  return {
    brandLogo: profile.brandLogo,
    shopName: profile.shopName,
    displayName: resolveBrandDisplayName(profile.shopName),
    initials: deriveBrandInitials(profile.shopName),
    isUploading: uploadMutation.isPending,
    isResetting: resetMutation.isPending,
    uploadLogo: uploadMutation.mutateAsync,
    resetLogo: resetMutation.mutateAsync,
  };
}
