import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import { AuthCardShell } from '@/components/layout/AuthCardShell';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PasswordInputField } from '@/components/ui/PasswordInputField';
import { PasswordStrengthMeter } from '@/components/ui/PasswordStrengthMeter';
import { useAuth } from '@/context/useAuth';
import { api, ensureCsrfCookie } from '@/lib/api';
import { evaluatePasswordStrength, extractAuthErrorMessage } from '@/lib/passwordStrength';
import { useAutofillLock } from '@/lib/useAutofillLock';
import type { User } from '@/types/api';

export function LoginPage() {
  const { user, loading, login, setUserData } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const emailAutofillLock = useAutofillLock(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: setupStatus, isPending: isSetupPending } = useQuery({
    queryKey: ['setup-status'],
    queryFn: async () => (await api.get<{ needs_setup: boolean }>('/api/setup/status')).data,
    retry: false,
    staleTime: 30000,
  });

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const needsSetup = setupStatus?.needs_setup === true;

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password, true);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setErrorMsg(
        extractAuthErrorMessage(err, 'Gagal masuk. Periksa koneksi backend dan kredensial Anda.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const strength = evaluatePasswordStrength(password);
    if (!strength.isAcceptable) {
      setErrorMsg('Kata sandi belum kuat. Gunakan minimal 8 karakter dengan huruf dan angka.');
      return;
    }

    if (password !== passwordConfirmation) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      await ensureCsrfCookie();
      const res = await api.post<{ user: User }>('/api/setup/owner', {
        name: name.trim(),
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
      });
      queryClient.setQueryData(['setup-status'], { needs_setup: false });
      setUserData(res.data.user);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setErrorMsg(extractAuthErrorMessage(err, 'Gagal mengaktifkan akun pemilik.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      title={isSetupPending ? 'Memuat Portal' : needsSetup ? 'Aktivasi Akun Pemilik' : 'Masuk'}
      badgeText={isSetupPending ? 'Menyiapkan' : needsSetup ? 'Setup Awal' : 'Admin Portal'}
    >
      {isSetupPending ? (
        <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
          <LoadingSpinner size="md" label="Memeriksa status instalasi" />
          <p className="text-xs text-ink-muted">Memeriksa status instalasi...</p>
        </div>
      ) : (
        <>
          {needsSetup && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-sky-500/25 bg-tone-info-bg px-3.5 py-2.5 text-xs text-tone-info-ink">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Instalasi baru terdeteksi. Buat akun pemilik toko pertama Anda—halaman ini otomatis mengunci setelah akun dibuat.
              </p>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-500/30 bg-tone-danger-bg px-3.5 py-2.5 text-sm text-tone-danger-ink"
            >
              {errorMsg}
            </div>
          )}

          <form
            key={needsSetup ? 'setup' : 'login'}
            autoComplete="off"
            onSubmit={(e) => void (needsSetup ? handleSetupSubmit(e) : handleLoginSubmit(e))}
            className="space-y-4"
          >
        {needsSetup && (
          <div>
            <label htmlFor="setup-name" className="mb-1.5 block text-sm font-medium text-ink">
              Nama Pemilik <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <div className="group relative flex items-center">
              <UserIcon
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted transition-colors duration-150 group-focus-within:text-accent-ink"
              />
              <input
                id="setup-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Nama lengkap Anda"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="min-h-11 w-full rounded-lg border border-line-input bg-input/90 py-2 pr-3.5 pl-10 text-base text-ink transition-all duration-150 focus:border-emerald-600 focus:bg-input focus:ring-4 focus:ring-emerald-500/15 focus:outline-none"
              />
            </div>
          </div>
        )}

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
              name={needsSetup ? 'gf_setup_email' : 'gf_login_email'}
              type="email"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="nama@email.com"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              {...emailAutofillLock}
              className="min-h-11 w-full rounded-lg border border-line-input bg-input/90 py-2 pr-3.5 pl-10 text-base text-ink transition-all duration-150 focus:border-emerald-600 focus:bg-input focus:ring-4 focus:ring-emerald-500/15 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <PasswordInputField
            id="password"
            name={needsSetup ? 'gf_setup_secret' : 'gf_login_secret'}
            label="Kata Sandi"
            autoComplete={needsSetup ? 'new-password' : 'off'}
            placeholder={needsSetup ? 'Min. 8 karakter, huruf & angka' : 'Masukkan kata sandi'}
            value={password}
            preventAutofill
            onChange={(next) => {
              setPassword(next);
              if (errorMsg) setErrorMsg(null);
            }}
          />

          {needsSetup ? (
            <PasswordStrengthMeter password={password} />
          ) : (
            <div className="mt-1.5 flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-accent-ink hover:underline"
              >
                Lupa kata sandi?
              </Link>
            </div>
          )}
        </div>

        {needsSetup && (
          <PasswordInputField
            id="password-confirmation"
            name="gf_setup_secret_confirm"
            label="Konfirmasi Kata Sandi"
            autoComplete="new-password"
            placeholder="Ulangi kata sandi"
            value={passwordConfirmation}
            preventAutofill
            onChange={(next) => {
              setPasswordConfirmation(next);
              if (errorMsg) setErrorMsg(null);
            }}
          />
        )}

        <Button
          type="submit"
          loading={submitting}
          className="group w-full bg-gradient-to-r from-emerald-700 via-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20 hover:from-emerald-600 hover:via-emerald-700 hover:to-teal-600 hover:shadow-lg hover:shadow-emerald-700/25"
        >
          <span>
            {submitting
              ? 'Memproses...'
              : needsSetup
                ? 'Aktifkan Akun & Masuk'
                : 'Masuk'}
          </span>
          {!submitting && (
            <ArrowRight
              className="h-4 w-4 transition-transform duration-150 motion-safe:group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          )}
        </Button>
      </form>
        </>
      )}
    </AuthCardShell>
  );
}
