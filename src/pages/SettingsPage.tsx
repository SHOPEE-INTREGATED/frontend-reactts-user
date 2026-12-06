import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Monitor, Moon, PanelLeftClose, PanelLeftOpen, RefreshCw, ShieldCheck, Sun } from 'lucide-react';
import { ShopeeFeeSchemaFields } from '@/components/pricing/ShopeeFeeSchemaFields';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/LoadingSpinner';
import { useTheme, type ThemePreference } from '@/context/useTheme';
import { api } from '@/lib/api';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { draftToFeePayload, feeConfigToDraft, type FeeSchemaDraft } from '@/lib/shopeeFeeSchema';
import type { FeeDriftAlert, ShopeeShopSummary, ShopFeeConfig } from '@/types/api';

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

function FeeConfigForm({
  initialConfig,
  onSaved,
}: {
  initialConfig: ShopFeeConfig | undefined;
  onSaved: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [feeDraft, setFeeDraft] = useState<FeeSchemaDraft>(() => feeConfigToDraft(initialConfig));

  const saveFeeConfig = useMutation({
    mutationFn: async () => {
      const payload = draftToFeePayload(feeDraft, initialConfig);
      return initialConfig?.id
        ? (await api.put<{ message: string }>(`/api/fee-configs/${initialConfig.id}`, payload)).data
        : (await api.post<{ message: string }>('/api/fee-configs', payload)).data;
    },
    onSuccess: (res) => {
      onSaved(res.message);
      void queryClient.invalidateQueries({ queryKey: ['fee-configs'] });
      void queryClient.invalidateQueries({ queryKey: ['pricing-calculator'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-strategy'] });
    },
  });

  const handleFeeSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveFeeConfig.mutate();
  };

  return (
    <form onSubmit={handleFeeSubmit} className="space-y-4">
      <ShopeeFeeSchemaFields draft={feeDraft} onChange={setFeeDraft} idPrefix="settings-fee" />

      <Button type="submit" loading={saveFeeConfig.isPending} className="w-full">
        {!saveFeeConfig.isPending && <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
        <span>{saveFeeConfig.isPending ? 'Menyimpan...' : 'Simpan Skema Potongan Shopee'}</span>
      </Button>
    </form>
  );
}

function getInitialOAuthFeedback(): string | null {
  const params = new URLSearchParams(window.location.search);
  const shopeeState = params.get('shopee');
  if (shopeeState === 'connected') {
    const syncedCount = params.get('synced_products');
    if (params.get('sync_warning') === '1') {
      return 'Toko Shopee berhasil terhubung, namun sinkronisasi awal produk sempat terganggu. Silakan klik "Sync Produk Shopee" di halaman Produk & HPP.';
    }
    return `Toko Shopee berhasil dihubungkan! ${syncedCount ?? 0} produk (normal & diarsipkan) otomatis ditarik ke aplikasi.`;
  }
  if (shopeeState === 'error') {
    return 'Otorisasi toko Shopee gagal atau dibatalkan. Silakan coba hubungkan ulang.';
  }
  return null;
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { preference, systemTheme, setPreference, sidebarHidden, setSidebarHidden } = useTheme();
  const [feedback, setFeedback] = useState<string | null>(getInitialOAuthFeedback);

  const { data: shopeeStatus, isLoading: isStatusLoading } = useQuery({
    queryKey: ['shopee-status'],
    queryFn: async () => (await api.get<ShopeeStatusPayload>('/api/shopee/status')).data,
  });

  const { data: feeData, isLoading: isFeeLoading } = useQuery({
    queryKey: ['fee-configs'],
    queryFn: async () =>
      (await api.get<{ fee_configs: ShopFeeConfig[]; drift_alerts: FeeDriftAlert[] }>('/api/fee-configs')).data,
  });

  const activeConfig = feeData?.fee_configs.find((c) => c.is_default) ?? feeData?.fee_configs[0];

  const detectDrift = useMutation({
    mutationFn: async () => (await api.post<{ message: string }>('/api/fee-configs/detect-drift')).data,
    onSuccess: (res) => {
      setFeedback(res.message);
      void queryClient.invalidateQueries({ queryKey: ['fee-configs'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-strategy'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleConnectShopee = async () => {
    try {
      const res = await api.get<{ auth_url: string }>('/api/shopee/auth-url');
      window.location.href = res.data.auth_url;
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Lengkapi .env Shopee dulu.';
      setFeedback(msg);
    }
  };

  const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'system', label: `Ikuti Sistem (${systemTheme === 'dark' ? 'Gelap' : 'Terang'})`, icon: Monitor },
    { value: 'light', label: 'Mode Terang', icon: Sun },
    { value: 'dark', label: 'Mode Gelap', icon: Moon },
  ];

  return (
    <AppLayout
      title="Pengaturan Tampilan, Integrasi Shopee & Tarif"
      subtitle="Atur tema gelap/terang, visibilitas sidebar, koneksi OAuth Shopee, dan konfigurasi tarif admin adaptif"
    >
      {feedback && (
        <div role="status" className="mb-6 rounded-lg border border-emerald-500/30 bg-tone-success-bg px-4 py-3 text-sm text-tone-success-ink">
          {feedback}
        </div>
      )}

      {/* Pengaturan Tampilan (Tema Gelap/Terang & Sidebar) */}
      <Card className="mb-6">
        <CardHeader
          title="Pengaturan Tampilan Dashboard"
          subtitle="Preferensi disimpan otomatis di browser Anda untuk sesi berikutnya"
        />
        <CardContent className="grid gap-6 md:grid-cols-2">
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-ink">Tema Latar Belakang</legend>
            <div className="grid gap-2 sm:grid-cols-3">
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

          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-ink">Tampilan Sidebar Samping (Desktop)</legend>
            <div className="grid grid-cols-2 gap-2">
              <label
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  !sidebarHidden
                    ? 'border-emerald-600 bg-accent-soft text-accent-ink'
                    : 'border-line-input bg-surface text-ink hover:bg-hover'
                }`}
              >
                <input
                  type="radio"
                  name="sidebar-visibility"
                  checked={!sidebarHidden}
                  onChange={() => setSidebarHidden(false)}
                  className="sr-only"
                />
                <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Tampilkan Sidebar</span>
              </label>

              <label
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  sidebarHidden
                    ? 'border-emerald-600 bg-accent-soft text-accent-ink'
                    : 'border-line-input bg-surface text-ink hover:bg-hover'
                }`}
              >
                <input
                  type="radio"
                  name="sidebar-visibility"
                  checked={sidebarHidden}
                  onChange={() => setSidebarHidden(true)}
                  className="sr-only"
                />
                <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sembunyikan Sidebar</span>
              </label>
            </div>
          </fieldset>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader
            title="Status Koneksi Toko Shopee"
            action={
              shopeeStatus && (
                <Badge tone={shopeeStatus.shop.status === 'connected' ? 'success' : 'warning'}>
                  {shopeeStatus.shop.status === 'connected' ? 'Connected' : 'Mode Demo'}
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

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button onClick={() => void handleConnectShopee()}>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Hubungkan / Otorisasi Toko Shopee</span>
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader
            title="Konfigurasi Tarif Potongan Shopee (% + Rp)"
            subtitle="Ubah angka di sini kapan saja saat Shopee merilis aturan biaya admin baru"
            action={
              <Button variant="outline" onClick={() => detectDrift.mutate()} loading={detectDrift.isPending}>
                {!detectDrift.isPending && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                <span>Cek Drift Aktual</span>
              </Button>
            }
          />
          <CardContent>
            {isFeeLoading ? (
              <LoadingState label="Memuat konfigurasi tarif..." />
            ) : (
              <FeeConfigForm
                key={activeConfig?.id ?? 'new'}
                initialConfig={activeConfig}
                onSaved={(msg) => setFeedback(msg)}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Riwayat Deteksi Perubahan Tarif (Fee Drift)" />
          <CardContent>
            <ul className="divide-y divide-line text-sm">
              {(feeData?.drift_alerts ?? []).map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium">
                      Setting {a.configured_rate}% &rarr; Aktual {a.observed_rate}% (Fixed:{' '}
                      {formatRupiah(a.observed_fixed_fee)})
                    </p>
                    <p className="text-xs text-ink-muted">
                      Sampel {a.sample_order_count} order • {formatDateTime(a.detected_at)}
                    </p>
                  </div>
                  <Badge tone={a.status === 'pending' ? 'warning' : a.status === 'applied' ? 'success' : 'neutral'}>
                    {a.status}
                  </Badge>
                </li>
              ))}
              {(feeData?.drift_alerts.length ?? 0) === 0 && (
                <li className="py-2 text-xs text-ink-muted">Belum ada riwayat deteksi perubahan tarif.</li>
              )}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Log Webhook & Sinkronisasi Terbaru" />
          <CardContent>
            <ul className="divide-y divide-line text-sm">
              {(shopeeStatus?.recent_webhooks ?? []).map((w) => (
                <li key={`wh-${w.id}`} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">
                      Webhook #{w.event_code} ({w.event_name}) {w.order_sn ? `• ${w.order_sn}` : ''}
                    </p>
                    <p className="text-xs text-ink-muted">{formatDateTime(w.received_at)}</p>
                  </div>
                  <Badge tone={w.status === 'processed' ? 'success' : w.status === 'failed' ? 'danger' : 'warning'}>
                    {w.status}
                  </Badge>
                </li>
              ))}
              {(shopeeStatus?.recent_sync_logs ?? []).map((log) => (
                <li key={`sync-${log.id}`} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">
                      Sync: {log.sync_type} ({log.records_synced} data)
                    </p>
                    <p className="text-xs text-ink-muted">{formatDateTime(log.finished_at)}</p>
                  </div>
                  <Badge tone={log.status === 'success' ? 'success' : 'danger'}>{log.status}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
