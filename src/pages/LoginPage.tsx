import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Moon, Sun } from 'lucide-react';
import { BrandLogoSlot } from '@/components/ui/BrandLogoSlot';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { InteractiveStageBackdrop } from '@/components/ui/InteractiveStageBackdrop';
import { useAuth } from '@/context/useAuth';
import { useTheme } from '@/context/useTheme';
import { useBrandLogo } from '@/lib/brandLogo';

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { isShopeeConnected, brandLogo, displayName, initials } = useBrandLogo(false);
  const [email, setEmail] = useState('admin@gesifresh.local');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login(email, password, true);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal masuk. Periksa koneksi backend Laravel dan kredensial Anda.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <InteractiveStageBackdrop
      variant="login"
      isShopeeConnected={isShopeeConnected}
      brandLogo={brandLogo}
      displayName={displayName}
      initials={initials}
      className="flex min-h-screen items-center justify-center overflow-hidden px-4 py-12"
    >
      <div className="absolute top-4 right-4 z-10">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={resolvedTheme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-input bg-surface/85 px-3 py-2 text-xs font-medium text-ink shadow-xs backdrop-blur-md transition-colors hover:bg-hover"
        >
          {resolvedTheme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Mode Terang</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span>Mode Gelap</span>
            </>
          )}
        </button>
      </div>

      <main className="gf-modal-panel relative z-10 w-full max-w-md">
        <Card className="gf-login-card overflow-hidden border-line bg-surface/92 backdrop-blur-md">
          <div aria-hidden="true" className="gf-login-accent-bar h-1 w-full" />
          <CardContent className="p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <BrandLogoSlot size="md" editable={false} authenticated={false} />
                <span className="truncate text-sm font-bold text-ink">{displayName}</span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-tone-success-bg px-2.5 py-0.5 text-[11px] font-medium text-tone-success-ink">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse"
                />
                Admin Portal
              </span>
            </div>

            <h1 className="mb-4 text-xl font-bold text-ink">Masuk</h1>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-rose-500/30 bg-tone-danger-bg px-3.5 py-2.5 text-sm text-tone-danger-ink"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">
                  Email <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <div className="group relative flex items-center">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted transition-colors duration-150 group-focus-within:text-accent-ink"
                  />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    className="min-h-11 w-full rounded-lg border border-line-input bg-input/90 py-2 pr-3.5 pl-10 text-base text-ink transition-all duration-150 focus:border-emerald-600 focus:bg-input focus:ring-4 focus:ring-emerald-500/15 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">
                  Kata Sandi <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <div className="group relative flex items-center">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted transition-colors duration-150 group-focus-within:text-accent-ink"
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    className="min-h-11 w-full rounded-lg border border-line-input bg-input/90 py-2 pr-12 pl-10 text-base text-ink transition-all duration-150 focus:border-emerald-600 focus:bg-input focus:ring-4 focus:ring-emerald-500/15 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1.5 inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                loading={submitting}
                className="group w-full bg-gradient-to-r from-emerald-700 via-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20 hover:from-emerald-600 hover:via-emerald-700 hover:to-teal-600 hover:shadow-lg hover:shadow-emerald-700/25"
              >
                <span>{submitting ? 'Memproses...' : 'Masuk'}</span>
                {!submitting && (
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 motion-safe:group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </InteractiveStageBackdrop>
  );
}
