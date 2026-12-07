import { CheckCircle2, Circle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { evaluatePasswordStrength } from '@/lib/passwordStrength';
import { cn } from '@/lib/utils';

interface PasswordStrengthMeterProps {
  password: string;
}

/** Accessible live password strength bar, strong/weak status badge, and requirements checklist. */
export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const result = evaluatePasswordStrength(password);

  if (result.level === 'empty') {
    return null;
  }

  const badgeTone =
    result.level === 'strong' ? 'success' : result.level === 'medium' ? 'warning' : 'danger';

  const activeSegmentClass =
    result.level === 'strong'
      ? 'bg-emerald-500'
      : result.level === 'medium'
        ? 'bg-amber-500'
        : 'bg-rose-500';

  const rules = [
    { key: 'minLength', label: 'Minimal 8 karakter', met: result.checks.minLength },
    { key: 'hasNumber', label: 'Mengandung angka (0-9)', met: result.checks.hasNumber },
    { key: 'hasUpperAndLower', label: 'Huruf besar & huruf kecil', met: result.checks.hasUpperAndLower },
    { key: 'hasSymbol', label: 'Simbol khusus (!@#$)', met: result.checks.hasSymbol },
  ];

  return (
    <div
      data-testid="password-strength-meter"
      data-strength-level={result.level}
      className="mt-2 rounded-lg border border-line bg-subtle/70 p-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-ink-muted">Status Keamanan:</span>
        <Badge tone={badgeTone}>{result.label}</Badge>
      </div>

      <div aria-hidden="true" className="mt-2 grid grid-cols-3 gap-1.5">
        {[1, 2, 3].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-1.5 rounded-full transition-colors duration-200',
              result.score >= segment ? activeSegmentClass : 'bg-line',
            )}
          />
        ))}
      </div>

      <p aria-live="polite" className="mt-1.5 text-[11px] leading-snug text-ink-muted">
        {result.description}
      </p>

      <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
        {rules.map((rule) => (
          <li
            key={rule.key}
            className={cn(
              'flex items-center gap-1.5 text-[11px]',
              rule.met ? 'text-tone-success-ink' : 'text-ink-muted',
            )}
          >
            {rule.met ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
            ) : (
              <Circle className="h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
