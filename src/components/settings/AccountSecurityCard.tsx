import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, Mail, User as UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { PasswordInputField } from '@/components/ui/PasswordInputField';
import { PasswordStrengthMeter } from '@/components/ui/PasswordStrengthMeter';
import { useAuth } from '@/context/useAuth';
import { api } from '@/lib/api';
import { evaluatePasswordStrength, extractAuthErrorMessage } from '@/lib/passwordStrength';
import type { User } from '@/types/api';

interface AccountFeedback {
  type: 'ok' | 'err';
  text: string;
}

/** Account security form in Settings enabling the shop owner to update name, email, and password safely. */
export function AccountSecurityCard() {
  const { user, setUserData } = useAuth();
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirmation, setNewPasswordConfirmation] = useState('');
  const [feedback, setFeedback] = useState<AccountFeedback | null>(null);

  const name = nameDraft ?? user?.name ?? '';
  const email = emailDraft ?? user?.email ?? '';

  const updateCredentialsMutation = useMutation({
    mutationFn: async () =>
      (
        await api.patch<{ message: string; user: User }>('/api/user/credentials', {
          name: name.trim(),
          email: email.trim(),
          current_password: currentPassword,
          new_password: newPassword !== '' ? newPassword : null,
          new_password_confirmation: newPassword !== '' ? newPasswordConfirmation : null,
        })
      ).data,
    onSuccess: (res) => {
      setUserData(res.user);
      setNameDraft(null);
      setEmailDraft(null);
      setCurrentPassword('');
      setNewPassword('');
      setNewPasswordConfirmation('');
      setFeedback({ type: 'ok', text: res.message });
    },
    onError: (err: unknown) => {
      setFeedback({
        type: 'err',
        text: extractAuthErrorMessage(err, 'Gagal memperbarui email atau kata sandi.'),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword !== '') {
      if (!evaluatePasswordStrength(newPassword).isAcceptable) {
        setFeedback({
          type: 'err',
          text: 'Kata sandi baru belum kuat. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.',
        });
        return;
      }

      if (newPassword !== newPasswordConfirmation) {
        setFeedback({
          type: 'err',
          text: 'Konfirmasi kata sandi baru tidak cocok.',
        });
        return;
      }
    }

    updateCredentialsMutation.mutate();
  };

  return (
    <Card className="mb-6">
      <CardHeader
        title="Akun & Keamanan Login"
        subtitle="Ganti nama pemilik, email login, atau perbarui kata sandi dengan verifikasi sandi saat ini"
      />
      <CardContent>
        {feedback && (
          <div
            role={feedback.type === 'err' ? 'alert' : 'status'}
            className={`mb-4 rounded-lg border px-3.5 py-2.5 text-sm ${
              feedback.type === 'err'
                ? 'border-rose-500/30 bg-tone-danger-bg text-tone-danger-ink'
                : 'border-emerald-500/30 bg-tone-success-bg text-tone-success-ink'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form autoComplete="off" onSubmit={handleSubmit} className="max-w-2xl space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="account-name" className="mb-1.5 block text-sm font-medium text-ink">
                Nama Pemilik <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <div className="group relative flex items-center">
                <UserIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted transition-colors duration-150 group-focus-within:text-accent-ink"
                />
                <input
                  id="account-name"
                  name="gf_account_name"
                  type="text"
                  autoComplete="off"
                  required
                  value={name}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    if (feedback) setFeedback(null);
                  }}
                  className="min-h-11 w-full rounded-lg border border-line-input bg-input/90 py-2 pr-3.5 pl-10 text-sm text-ink transition-all duration-150 focus:border-emerald-600 focus:bg-input focus:ring-4 focus:ring-emerald-500/15 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="account-email" className="mb-1.5 block text-sm font-medium text-ink">
                Email Login <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <div className="group relative flex items-center">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted transition-colors duration-150 group-focus-within:text-accent-ink"
                />
                <input
                  id="account-email"
                  name="gf_account_email"
                  type="email"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => {
                    setEmailDraft(e.target.value);
                    if (feedback) setFeedback(null);
                  }}
                  className="min-h-11 w-full rounded-lg border border-line-input bg-input/90 py-2 pr-3.5 pl-10 text-sm text-ink transition-all duration-150 focus:border-emerald-600 focus:bg-input focus:ring-4 focus:ring-emerald-500/15 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <PasswordInputField
            id="account-current-password"
            name="gf_account_current_secret"
            label="Kata Sandi Saat Ini (Wajib untuk Konfirmasi)"
            autoComplete="off"
            placeholder="Masukkan kata sandi saat ini"
            value={currentPassword}
            preventAutofill
            onChange={(next) => {
              setCurrentPassword(next);
              if (feedback) setFeedback(null);
            }}
          />

          <div className="border-t border-line pt-4">
            <PasswordInputField
              id="account-new-password"
              name="new_password"
              label="Kata Sandi Baru (Opsional)"
              autoComplete="new-password"
              placeholder="Kosongkan jika hanya mengganti nama atau email"
              required={false}
              value={newPassword}
              onChange={(next) => {
                setNewPassword(next);
                if (feedback) setFeedback(null);
              }}
            />
            {newPassword === '' ? (
              <p className="mt-1.5 text-xs text-ink-muted">
                Biarkan kosong bila hanya mengubah nama atau email. Jika diisi, gunakan minimal 8 karakter dengan huruf besar, huruf kecil, angka, dan simbol agar Strong.
              </p>
            ) : (
              <PasswordStrengthMeter password={newPassword} />
            )}
          </div>

          {newPassword !== '' && (
            <PasswordInputField
              id="account-new-password-confirmation"
              name="new_password_confirmation"
              label="Konfirmasi Kata Sandi Baru"
              autoComplete="new-password"
              placeholder="Ulangi kata sandi baru"
              value={newPasswordConfirmation}
              onChange={(next) => {
                setNewPasswordConfirmation(next);
                if (feedback) setFeedback(null);
              }}
            />
          )}

          <div className="pt-1">
            <Button type="submit" loading={updateCredentialsMutation.isPending}>
              {!updateCredentialsMutation.isPending && <KeyRound className="h-4 w-4" aria-hidden="true" />}
              <span>
                {updateCredentialsMutation.isPending ? 'Menyimpan...' : 'Simpan Email & Kata Sandi'}
              </span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
