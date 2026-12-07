import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { AuthCardShell } from '@/components/layout/AuthCardShell';
import { Button } from '@/components/ui/Button';
import { PasswordInputField } from '@/components/ui/PasswordInputField';
import { PasswordStrengthMeter } from '@/components/ui/PasswordStrengthMeter';
import { api, ensureCsrfCookie } from '@/lib/api';
import { evaluatePasswordStrength, extractAuthErrorMessage } from '@/lib/passwordStrength';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get('token') ?? '');
  const [email, setEmail] = useState(() => searchParams.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!token) {
      setErrorMsg('Token reset kata sandi tidak ditemukan di tautan. Silakan ajukan ulang.');
      return;
    }

    if (!evaluatePasswordStrength(password).isAcceptable) {
      setErrorMsg('Kata sandi baru belum kuat. Gunakan minimal 8 karakter dengan huruf dan angka.');
      return;
    }

    if (password !== passwordConfirmation) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      await ensureCsrfCookie();
      const res = await api.post<{ message: string }>('/api/reset-password', {
        token,
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
      });
      setDoneMessage(res.data.message);
      setPassword('');
      setPasswordConfirmation('');
    } catch (err: unknown) {
      setErrorMsg(extractAuthErrorMessage(err, 'Gagal memperbarui kata sandi.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell title="Buat Kata Sandi Baru" badgeText="Reset Sandi">
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-500/30 bg-tone-danger-bg px-3.5 py-2.5 text-sm text-tone-danger-ink"
        >
          {errorMsg}
        </div>
      )}

      {doneMessage ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-tone-success-bg px-3.5 py-3 text-sm text-tone-success-ink"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{doneMessage}</p>
          </div>
          <Link
            to="/login"
            className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2 text-sm font-medium text-white shadow-md hover:from-emerald-600 hover:to-teal-600"
          >
            Masuk dengan Kata Sandi Baru
          </Link>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="mb-1.5 block text-sm font-medium text-ink">
              Email Akun <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <div className="group relative flex items-center">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted transition-colors duration-150 group-focus-within:text-accent-ink"
              />
              <input
                id="reset-email"
                name="email"
                type="email"
                autoComplete="email"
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
            <PasswordInputField
              id="reset-password"
              name="password"
              label="Kata Sandi Baru"
              autoComplete="new-password"
              placeholder="Min. 8 karakter, huruf & angka"
              value={password}
              onChange={(next) => {
                setPassword(next);
                if (errorMsg) setErrorMsg(null);
              }}
            />
            <PasswordStrengthMeter password={password} />
          </div>

          <PasswordInputField
            id="reset-password-confirmation"
            name="password_confirmation"
            label="Konfirmasi Kata Sandi Baru"
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru"
            value={passwordConfirmation}
            onChange={(next) => {
              setPasswordConfirmation(next);
              if (errorMsg) setErrorMsg(null);
            }}
          />

          <Button
            type="submit"
            loading={submitting}
            className="w-full bg-gradient-to-r from-emerald-700 via-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20 hover:from-emerald-600 hover:via-emerald-700 hover:to-teal-600"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
          </Button>
        </form>
      )}

      <div className="mt-4 border-t border-line pt-4">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke halaman Login
        </Link>
      </div>
    </AuthCardShell>
  );
}
