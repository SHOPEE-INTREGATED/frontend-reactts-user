import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { BrandLogoSlot } from '@/components/ui/BrandLogoSlot';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { useAuth } from '@/context/useAuth';
import { useTheme } from '@/context/useTheme';
import { formatLoginBrandTitle, readCachedShopName } from '@/lib/brandLogo';

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@gesifresh.local');
  const [loginTitle] = useState(() => formatLoginBrandTitle(readCachedShopName()));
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
    <div className="relative flex min-h-screen items-center justify-center bg-app px-4 py-12 text-ink">
      <div className="absolute top-4 right-4">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={resolvedTheme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-hover"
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

      <main className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <BrandLogoSlot size="lg" editable={false} />
          </div>
          <h1 className="text-2xl font-bold text-ink">{loginTitle}</h1>
          <p className="mt-1 text-sm text-ink-muted">Masuk ke dashboard manajemen toko &amp; analitik profit</p>
        </div>

        <Card>
          <CardContent>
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
                  className="min-h-11 w-full rounded-lg border border-line-input bg-input px-3.5 py-2 text-base text-ink"
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">
                  Kata Sandi <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <div className="relative flex items-center">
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
                    className="min-h-11 w-full rounded-lg border border-line-input bg-input py-2 pr-12 pl-3.5 text-base text-ink"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1.5 inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button type="submit" loading={submitting} className="w-full">
                {submitting ? 'Memproses...' : 'Masuk ke Dashboard'}
              </Button>
            </form>

            <div className="mt-5 rounded-lg border border-emerald-500/30 bg-tone-success-bg p-3 text-xs text-tone-success-ink">
              <p className="font-semibold">Akun Demo Lokal (hasil seeder):</p>
              <p className="mt-0.5">
                Email: <code>admin@gesifresh.local</code> • Password: <code>password123</code>
              </p>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
