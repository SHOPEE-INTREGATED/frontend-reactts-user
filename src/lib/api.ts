import axios from 'axios';

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_URL as string | undefined) || '';
  if (
    (import.meta.env.DEV || !['localhost', '127.0.0.1'].includes(window.location.hostname)) &&
    /^https?:\/\/(localhost|127\.0\.0\.1):8000\/?$/i.test(configured)
  ) {
    return '';
  }
  if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
    return configured.replace('://localhost:', '://127.0.0.1:');
  }
  return configured;
}

export const API_BASE_URL = resolveApiBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

let unauthorizedHandler: (() => void) | null = null;

/** Register a callback triggered when an authenticated API request receives HTTP 401. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const axiosErr = error as { response?: { status?: number }; config?: { url?: string } };
    const status = axiosErr?.response?.status;
    const url = axiosErr?.config?.url || '';

    if (
      status === 401 &&
      !url.includes('/api/login') &&
      !url.includes('/api/logout') &&
      !url.includes('/api/user') &&
      unauthorizedHandler
    ) {
      unauthorizedHandler();
    }

    return Promise.reject(error);
  },
);

export async function ensureCsrfCookie(): Promise<void> {
  await api.get('/sanctum/csrf-cookie');
}
