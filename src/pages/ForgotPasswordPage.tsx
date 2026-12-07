import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { AuthCardShell } from '@/components/layout/AuthCardShell';
import { Button } from '@/components/ui/Button';
import { api, ensureCsrfCookie } from '@/lib/api';
import { extractAuthErrorMessage } from '@/lib/passwordStrength';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSentMessage(null);
    setSubmitting(true);
    try {
      await ensureCsrfCookie();
      const res = await api.post<{ message: string }>('/api/forgot-password', {
        email: email.trim(),
      });
      setSentMessage(res.data.message);
    } catch (err: unknown) {
      setErrorMsg(extractAuthErrorMessage(err, 'Gagal mengirim permintaan reset kata sandi.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell title="Lupa Kata Sandi" badgeText="Pemulihan Akun">
      <p className="mb-4 text-xs leading-relaxed text-ink-muted">
        Masukkan email akun pemilik Anda. Jika terdaftar, tautan untuk membuat kata sandi baru akan dikirim ke email tersebut.
      </p>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-500/30 bg-tone-danger-bg px-3.5 py-2.5 text-sm text-tone-danger-ink"
        >
          {errorMsg}
        </div>
      )}

      {sentMessage && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-emerald-500/30 bg-tone-success-bg px-3.5 py-2.5 text-sm text-tone-success-ink"
        >
          {sentMessage}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-medium text-ink">
            Email Terdaftar <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <div className="group relative flex items-center">
            <Mail
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted transition-colors duration-150 group-focus-within:text-accent-ink"
            />
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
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
              className="min-h-11 w-full rounded-lg border border-line-input bg-input/90 py-2 pr-3.5 pl-10 text-base text-ink transition-all duration-150 focus:border-emerald-600 focus:bg-input focus:ring-4 focus:ring-emerald-500/15 focus:outline-none"
            />
          </div>
        </div>

        <Button
          type="submit"
          loading={submitting}
          className="w-full bg-gradient-to-r from-emerald-700 via-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20 hover:from-emerald-600 hover:via-emerald-700 hover:to-teal-600"
        >
          {!submitting && <Send className="h-4 w-4" aria-hidden="true" />}
          <span>{submitting ? 'Mengirim Tautan...' : 'Kirim Tautan Reset'}</span>
        </Button>
      </form>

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
