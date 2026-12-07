import type { ButtonHTMLAttributes } from 'react';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-emerald-700 text-white hover:bg-emerald-800 border-transparent',
  secondary: 'bg-subtle text-ink hover:bg-hover border-line',
  outline: 'bg-surface text-ink border-line-input hover:bg-hover',
  danger: 'bg-rose-700 text-white hover:bg-rose-800 border-transparent',
  ghost: 'bg-transparent text-ink hover:bg-hover border-transparent',
};

export function Button({
  variant = 'primary',
  type = 'button',
  loading = false,
  className,
  disabled,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-all duration-150 motion-safe:active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {loading && <LoadingSpinner size="sm" tone="current" label="Sedang memproses" />}
      {children}
    </button>
  );
}
