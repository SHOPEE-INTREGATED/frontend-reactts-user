import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, ExternalLink, Monitor, Moon, RefreshCw, Sun } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/LoadingSpinner';
import { useTheme, type ThemePreference } from '@/context/useTheme';
import { api } from '@/lib/api';
import { BRAND_LOGO_QUERY_KEY } from '@/lib/brandLogo';
import { formatDateTime } from '@/lib/format';
import type { ShopeeShopSummary } from '@/types/api';

interface ShopeeStatusPayload {
  is_configured: boolean;
  is_sandbox: boolean;
  redirect_uri: string;
  webhook_url: string;
  shop: ShopeeShopSummary;
  recent_sync_logs: Array<{
    id: number;
    sync_type: string;
    status: string;
    records_synced: number;
    error_message: string | null;
    finished_at: string | null;
  }>;
  recent_webhooks: Array<{
    id: number;
    event_code: number;
    event_name: string;
    order_sn: string | null;
    status: string;
    received_at: string;
  }>;
}

const SYNC_TYPE_LABELS: Record<string, string> = {
  products: 'Sinkronisasi Produk Shopee',
  orders: 'Sinkronisasi Pesanan Shopee',
  token_refresh: 'Pembaruan Token Shopee',
};

interface SettingsFeedback {
  type: 'ok' | 'err';
  text: string;
}

function getInitialOAuthFeedback(): SettingsFeedback | null {
  const params = new URLSearchParams(window.location.search);
  const shopeeState = params.get('shopee');
  if (shopeeState === 'connected') {
    const syncedCount = params.get('synced_products');
    const syncedOrders = params.get('synced_orders');
    if (params.get('sync_warning') === '1') {
      return {
        type: 'ok',
        text: 'Toko Shopee berhasil terhubung, namun sinkronisasi awal produk sempat terganggu. Silakan klik "Sync Produk Shopee" di halaman Produk dan Penjualan.',
      };
    }
    const orderNote = syncedOrders ? ` dan ${syncedOrders} pesanan` : '';
    return {
      type: 'ok',
      text: `Toko Shopee berhasil dihubungkan! ${syncedCount ?? 0} produk (normal & diarsipkan)${orderNote} otomatis ditarik ke aplikasi.`,
    };
  }
  if (shopeeState === 'error') {
    return {
      type: 'err',
      text: 'Otorisasi toko Shopee gagal atau dibatalkan. Silakan coba hubungkan ulang.',
    };
  }
  return null;
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { preference, systemTheme, setPreference } = useTheme();
  const [feedback, setFeedback] = useState<SettingsFeedback | null>(getInitialOAuthFeedback);
  const [isConnecting, setIsConnecting] = useState(false);
  const [showConnectionLogs, setShowConnectionLogs] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('shopee')) {
      if (params.get('shopee') === 'connected') {
        void queryClient.invalidateQueries({ queryKey: BRAND_LOGO_QUERY_KEY });
      }
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [queryClient]);

  const { data: shopeeStatus, isLoading: isStatusLoading } = useQuery({
    queryKey: ['shopee-status'],
    queryFn: async () => (await api.get<ShopeeStatusPayload>('/api/shopee/status')).data,
  });

  const refreshTokenMutation = useMutation({
    mutationFn: async () => (await api.post<{ message: string }>('/api/shopee/refresh-token')).data,
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      void queryClient.invalidateQueries({ queryKey: ['shopee-status'] });
      void queryClient.invalidateQueries({ queryKey: BRAND_LOGO_QUERY_KEY });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memperbarui token Shopee.';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const handleConnectShopee = async () => {
    setFeedback(null);
    setIsConnecting(true);
    try {
      const res = await api.get<{ auth_url: string }>('/api/shopee/auth-url');
      window.location.href = res.data.auth_url;
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Lengkapi kredensial Shopee pada file .env backend terlebih dahulu.';
      setFeedback({ type: 'err', text: msg });
      setIsConnecting(false);
    }
  };

  const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'system', label: `Ikuti Sistem (${systemTheme === 'dark' ? 'Gelap' : 'Terang'})`, icon: Monitor },
    { value: 'light', label: 'Mode Terang', icon: Sun },
    { value: 'dark', label: 'Mode Gelap', icon: Moon },
  ];

  const syncLogs = shopeeStatus?.recent_sync_logs ?? [];
  const webhookLogs = shopeeStatus?.recent_webhooks ?? [];
  const totalConnectionLogs = syncLogs.length + webhookLogs.length;

  return (
    <AppLayout
      title="Pengaturan Tampilan & Koneksi Shopee"
      subtitle="Atur tema tampilan aplikasi dan kelola koneksi integrasi akun Shopee Anda"
    >
      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'err'
              ? 'border-rose-500/30 bg-tone-danger-bg text-tone-danger-ink'
              : 'border-emerald-500/30 bg-tone-success-bg text-tone-success-ink'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Card className="mb-6">
        <CardContent>
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-ink">Tema Latar Belakang</legend>
            <div className="grid max-w-2xl gap-2 sm:grid-cols-3">
              {themeOptions.map(({ value, label, icon: Icon }) => {
                const selected = preference === value;
                return (
                  <label
                    key={value}
                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-emerald-600 bg-accent-soft text-accent-ink'
                        : 'border-line-input bg-surface text-ink hover:bg-hover'
                    }`}
                  >
                    <input
                      type="radio"
                      name="theme-preference"
                      value={value}
                      checked={selected}
                      onChange={() => setPreference(value)}
                      className="sr-only"
                    />
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title="Status Koneksi Toko Shopee"
          subtitle="Kelola koneksi OAuth antara aplikasi ini dengan toko Shopee Seller Centre Anda"
          action={
            shopeeStatus && (
              <Badge
                tone={
                  shopeeStatus.shop.status === 'connected'
                    ? 'success'
                    : shopeeStatus.shop.status === 'disconnected'
                      ? 'danger'
                      : 'warning'
                }
              >
                {shopeeStatus.shop.status === 'connected'
                  ? 'Connected'
                  : shopeeStatus.shop.status === 'disconnected'
                    ? 'Terputus (Otorisasi Ulang)'
                    : 'Mode Demo'}
              </Badge>
            )
          }
        />
        <CardContent className="space-y-4 text-sm">
          {isStatusLoading && <LoadingState label="Memuat status koneksi Shopee..." />}
          {shopeeStatus && (
            <>
              <dl className="divide-y divide-line">
                <div className="flex justify-between py-2">
                  <dt className="text-ink-muted">Toko Aktif</dt>
                  <dd className="font-semibold">
                    {shopeeStatus.shop.shop_name} (ID: {shopeeStatus.shop.shop_id})
                  </dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-ink-muted">Environment</dt>
                  <dd>{shopeeStatus.is_sandbox ? 'Sandbox (test-stable)' : 'Production'}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-ink-muted">Kredensial Partner (.env)</dt>
                  <dd>
                    <Badge tone={shopeeStatus.is_configured ? 'success' : 'warning'}>
                      {shopeeStatus.is_configured ? 'Terisi' : 'Belum Diisi'}
                    </Badge>
                  </dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-ink-muted">Access Token Expire</dt>
                  <dd>{formatDateTime(shopeeStatus.shop.token_expires_at)}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-ink-muted">Batas Otorisasi 365 Hari</dt>
                  <dd>{formatDateTime(shopeeStatus.shop.auth_expires_at)}</dd>
                </div>
                <div className="py-2">
                  <dt className="text-ink-muted">OAuth Redirect URI</dt>
                  <dd className="mt-1">
                    <code className="break-all rounded-sm bg-subtle px-1.5 py-0.5 text-xs">{shopeeStatus.redirect_uri}</code>
                  </dd>
                </div>
                <div className="py-2">
                  <dt className="text-ink-muted">Webhook Callback URL (HTTPS ngrok / domain)</dt>
                  <dd className="mt-1">
                    <code className="break-all rounded-sm bg-subtle px-1.5 py-0.5 text-xs">{shopeeStatus.webhook_url}</code>
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={() => void handleConnectShopee()} loading={isConnecting}>
                    {!isConnecting && <ExternalLink className="h-4 w-4" aria-hidden="true" />}
                    <span>{isConnecting ? 'Membuka Halaman Otorisasi Shopee...' : 'Hubungkan / Otorisasi Toko Shopee'}</span>
                  </Button>

                  {shopeeStatus.shop.status === 'connected' && (
                    <Button
                      type="button"
                      variant="outline"
                      loading={refreshTokenMutation.isPending}
                      onClick={() => refreshTokenMutation.mutate()}
                    >
                      {!refreshTokenMutation.isPending && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                      <span>{refreshTokenMutation.isPending ? 'Memperbarui Token...' : 'Perbarui Token'}</span>
                    </Button>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  aria-expanded={showConnectionLogs}
                  aria-controls="shopee-connection-logs"
                  onClick={() => setShowConnectionLogs((open) => !open)}
                >
                  {showConnectionLogs ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {showConnectionLogs
                      ? 'Sembunyikan Cek Log Koneksi'
                      : `Cek Log Koneksi Shopee${totalConnectionLogs > 0 ? ` (${totalConnectionLogs})` : ''}`}
                  </span>
                </Button>
              </div>

              {showConnectionLogs && (
                <div
                  id="shopee-connection-logs"
                  className="mt-4 rounded-xl border border-line bg-subtle/50 p-4"
                >
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    Riwayat Sinkronisasi &amp; Notifikasi Koneksi Shopee
                  </h3>
                  {totalConnectionLogs === 0 ? (
                    <p className="text-xs text-ink-muted">
                      Belum ada aktivitas koneksi Shopee. Log akan muncul otomatis saat toko dihubungkan atau sinkronisasi dijalankan.
                    </p>
                  ) : (
                    <ul className="divide-y divide-line text-sm">
                      {syncLogs.map((log) => (
                        <li key={`sync-${log.id}`} className="flex items-center justify-between gap-3 py-2">
                          <div>
                            <p className="font-medium text-ink">
                              {SYNC_TYPE_LABELS[log.sync_type] ?? `Sinkronisasi (${log.sync_type})`} • {log.records_synced} data
                            </p>
                            <p className="text-xs text-ink-muted">
                              {formatDateTime(log.finished_at)}
                              {log.error_message ? ` • ${log.error_message}` : ''}
                            </p>
                          </div>
                          <Badge tone={log.status === 'success' ? 'success' : 'danger'}>
                            {log.status === 'success' ? 'Berhasil' : 'Gagal'}
                          </Badge>
                        </li>
                      ))}
                      {webhookLogs.map((w) => (
                        <li key={`wh-${w.id}`} className="flex items-center justify-between gap-3 py-2">
                          <div>
                            <p className="font-medium text-ink">
                              Notifikasi Shopee ({w.event_name}) {w.order_sn ? `• ${w.order_sn}` : ''}
                            </p>
                            <p className="text-xs text-ink-muted">{formatDateTime(w.received_at)}</p>
                          </div>
                          <Badge tone={w.status === 'processed' ? 'success' : w.status === 'failed' ? 'danger' : 'warning'}>
                            {w.status === 'processed' ? 'Diproses' : w.status === 'failed' ? 'Gagal' : 'Menunggu'}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </AppLayout>
  );
}
