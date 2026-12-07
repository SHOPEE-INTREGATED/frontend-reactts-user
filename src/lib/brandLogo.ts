import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const BRAND_PROFILE_STORAGE_KEY = 'gf_brand_profile_v1';
const LEGACY_LOGO_STORAGE_KEY = 'gf_brand_logo_v1';
const LEGACY_SHOP_NAME_STORAGE_KEY = 'gf_brand_shop_name_v1';

export const DEFAULT_UNCONNECTED_BRAND_NAME = 'Shopee Seller';
export const DEFAULT_CONNECTED_BRAND_NAME = 'Shopee Seller';

export interface ShopConnectionBadge {
  tone: 'success' | 'danger' | 'warning';
  label: string;
  isConnected: boolean;
}

/** Resolve unified status badge tone and label for connected, disconnected, or pending Shopee store states. */
export function resolveShopConnectionBadge(status: string, shopId: number): ShopConnectionBadge {
  if (status === 'connected') {
    return {
      tone: 'success',
      label: 'Terhubung Shopee Live/Sandbox',
      isConnected: true,
    };
  }
  if (status === 'disconnected' && shopId > 0) {
    return {
      tone: 'danger',
      label: 'Terputus (Otorisasi Ulang)',
      isConnected: false,
    };
  }
  return {
    tone: 'warning',
    label: 'Belum Terhubung Shopee',
    isConnected: false,
  };
}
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
const VALID_REMOTE_LOGO_URL_RE = /^https?:\/\/[^\s"'<>]+$/i;

export interface BrandProfileData {
  isShopeeConnected: boolean;
  brandLogo: string | null;
  shopeeLogoUrl: string | null;
  isCustomLogo: boolean;
  shopName: string;
}

interface BrandLogoApiResponse {
  is_shopee_connected?: boolean;
  brand_logo?: string | null;
  shopee_logo_url?: string | null;
  is_custom_logo?: boolean;
  shop_name?: string | null;
}

const DEFAULT_UNCONNECTED_PROFILE: BrandProfileData = {
  isShopeeConnected: false,
  brandLogo: null,
  shopeeLogoUrl: null,
  isCustomLogo: false,
  shopName: DEFAULT_UNCONNECTED_BRAND_NAME,
};

/** Check whether a value is a safe raster data URL accepted for uploaded logos. */
export function isValidBrandLogoDataUrl(value: unknown): value is string {
  return typeof value === 'string' && VALID_LOGO_DATA_URL_RE.test(value);
}

/** Check whether a value is an accepted image source (safe data URL or Shopee HTTP(S) CDN URL). */
export function isValidBrandImageSource(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    (VALID_LOGO_DATA_URL_RE.test(value) || VALID_REMOTE_LOGO_URL_RE.test(value.trim()))
  );
}

/** Normalize the active Shopee shop name for top-left brand display. */
export function resolveBrandDisplayName(shopName?: string | null, isShopeeConnected = true): string {
  if (!isShopeeConnected) {
    return DEFAULT_UNCONNECTED_BRAND_NAME;
  }
  const trimmed = typeof shopName === 'string' ? shopName.trim() : '';
  return trimmed !== '' ? trimmed : DEFAULT_CONNECTED_BRAND_NAME;
}

/** Derive 2-letter uppercase fallback initials from the active connected shop name. */
export function deriveBrandInitials(shopName?: string | null): string {
  const tokens = resolveBrandDisplayName(shopName, true)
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

/** Normalize raw API branding response cleanly into a single safe profile object. */
export function normalizeBrandProfile(
  payload: BrandLogoApiResponse,
  fallbackShopName?: string | null,
): BrandProfileData {
  const isConnected = Boolean(payload.is_shopee_connected);
  if (!isConnected) {
    return DEFAULT_UNCONNECTED_PROFILE;
  }

  const candidateName =
    typeof payload.shop_name === 'string' && payload.shop_name.trim() !== ''
      ? payload.shop_name.trim()
      : fallbackShopName;

  const shopeeLogoUrl = isValidBrandImageSource(payload.shopee_logo_url)
    ? payload.shopee_logo_url.trim()
    : null;
  const brandLogo = isValidBrandImageSource(payload.brand_logo)
    ? payload.brand_logo.trim()
    : shopeeLogoUrl;
  const isCustomLogo = Boolean(payload.is_custom_logo) && isValidBrandLogoDataUrl(brandLogo);

  return {
    isShopeeConnected: true,
    brandLogo,
    shopeeLogoUrl,
    isCustomLogo,
    shopName: resolveBrandDisplayName(candidateName, true),
  };
}

/** Read the cached brand profile from localStorage if valid. */
export function readCachedBrandProfile(): BrandProfileData {
  if (typeof window === 'undefined') return DEFAULT_UNCONNECTED_PROFILE;
  try {
    const raw = window.localStorage.getItem(BRAND_PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_UNCONNECTED_PROFILE;
    const parsed = JSON.parse(raw) as Partial<BrandProfileData> | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.isShopeeConnected) {
      return DEFAULT_UNCONNECTED_PROFILE;
    }

    const shopeeLogoUrl = isValidBrandImageSource(parsed.shopeeLogoUrl) ? parsed.shopeeLogoUrl.trim() : null;
    const brandLogo = isValidBrandImageSource(parsed.brandLogo) ? parsed.brandLogo.trim() : shopeeLogoUrl;

    return {
      isShopeeConnected: true,
      brandLogo,
      shopeeLogoUrl,
      isCustomLogo: Boolean(parsed.isCustomLogo) && isValidBrandLogoDataUrl(brandLogo),
      shopName: resolveBrandDisplayName(parsed.shopName, true),
    };
  } catch {
    return DEFAULT_UNCONNECTED_PROFILE;
  }
}

/** Persist the normalized brand profile in localStorage so Login and Sidebar start synchronized. */
export function writeCachedBrandProfile(profile: BrandProfileData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    window.localStorage.removeItem(LEGACY_LOGO_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_SHOP_NAME_STORAGE_KEY);
  } catch {
    // Ignore storage quota or private-browsing errors cleanly
  }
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

/** Shared hook syncing the Shopee logo, manual user override, and shop name across Sidebar and LoginPage. */
export function useBrandLogo(authenticated = true) {
  const queryClient = useQueryClient();

  const logoQuery = useQuery({
    queryKey: BRAND_LOGO_QUERY_KEY,
    staleTime: 60 * 1000,
    initialData: () => readCachedBrandProfile(),
    initialDataUpdatedAt: 0,
    queryFn: async () => {
      const endpoint = authenticated ? '/api/shopee/logo' : '/api/brand-preview';
      const res = await api.get<BrandLogoApiResponse>(endpoint);
      const next = normalizeBrandProfile(res.data);
      writeCachedBrandProfile(next);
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
      return normalizeBrandProfile(
        {
          is_shopee_connected: res.data.is_shopee_connected ?? true,
          brand_logo: res.data.brand_logo ?? dataUrl,
          shopee_logo_url: res.data.shopee_logo_url ?? current?.shopeeLogoUrl ?? null,
          is_custom_logo: res.data.is_custom_logo ?? true,
          shop_name: res.data.shop_name,
        },
        current?.shopName,
      );
    },
    onSuccess: (nextProfile) => {
      writeCachedBrandProfile(nextProfile);
      queryClient.setQueryData(BRAND_LOGO_QUERY_KEY, nextProfile);
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const res = await api.delete<BrandLogoApiResponse>('/api/shopee/logo');
      const current = queryClient.getQueryData<BrandProfileData>(BRAND_LOGO_QUERY_KEY);
      const fallbackShopeeLogo = res.data.shopee_logo_url ?? current?.shopeeLogoUrl ?? null;
      return normalizeBrandProfile(
        {
          is_shopee_connected: res.data.is_shopee_connected ?? true,
          brand_logo: res.data.brand_logo ?? fallbackShopeeLogo,
          shopee_logo_url: fallbackShopeeLogo,
          is_custom_logo: false,
          shop_name: res.data.shop_name,
        },
        current?.shopName,
      );
    },
    onSuccess: (nextProfile) => {
      writeCachedBrandProfile(nextProfile);
      queryClient.setQueryData(BRAND_LOGO_QUERY_KEY, nextProfile);
    },
  });

  const profile = logoQuery.data ?? DEFAULT_UNCONNECTED_PROFILE;

  return {
    isShopeeConnected: profile.isShopeeConnected,
    brandLogo: profile.brandLogo,
    shopeeLogoUrl: profile.shopeeLogoUrl,
    isCustomLogo: profile.isCustomLogo,
    shopName: profile.shopName,
    displayName: profile.shopName,
    initials: deriveBrandInitials(profile.shopName),
    isUploading: uploadMutation.isPending,
    isResetting: resetMutation.isPending,
    uploadLogo: uploadMutation.mutateAsync,
    resetLogo: resetMutation.mutateAsync,
  };
}
