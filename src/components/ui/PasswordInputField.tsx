import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useAutofillLock } from '@/lib/useAutofillLock';

interface PasswordInputFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  preventAutofill?: boolean;
}

/** Shared accessible password field with left lock icon and visibility toggle button. */
export function PasswordInputField({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete = 'current-password',
  placeholder,
  required = true,
  preventAutofill = false,
}: PasswordInputFieldProps) {
  const [visible, setVisible] = useState(false);
  const autofillLock = useAutofillLock(preventAutofill);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label} {required && <span aria-hidden="true" className="text-rose-600">*</span>}
      </label>
      <div className="group relative flex items-center">
        <Lock
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted transition-colors duration-150 group-focus-within:text-accent-ink"
        />
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...autofillLock}
          className="min-h-11 w-full rounded-lg border border-line-input bg-input/90 py-2 pr-12 pl-10 text-base text-ink transition-all duration-150 focus:border-emerald-600 focus:bg-input focus:ring-4 focus:ring-emerald-500/15 focus:outline-none"
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-label={visible ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
          onClick={() => setVisible((prev) => !prev)}
          className="absolute right-1.5 inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
