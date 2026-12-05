import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

type SpinnerSize = 'sm' | 'md' | 'lg';
type SpinnerTone = 'brand' | 'current';

const SIZE_STYLES: Record<SpinnerSize, CSSProperties> = {
  sm: { '--spinner-size': '1rem', '--spinner-thickness': '2px' } as CSSProperties,
  md: { '--spinner-size': '1.75rem', '--spinner-thickness': '3px' } as CSSProperties,
  lg: { '--spinner-size': '2.5rem', '--spinner-thickness': '3.5px' } as CSSProperties,
};

export function LoadingSpinner({
  size = 'md',
  tone = 'brand',
  label = 'Memuat data',
  className,
}: {
  size?: SpinnerSize;
  tone?: SpinnerTone;
  label?: string;
  className?: string;
}) {
  return (
    <progress
      aria-label={label}
      style={SIZE_STYLES[size]}
      className={cn(
        'loading-spinner',
        tone === 'current' && 'loading-spinner--current',
        className,
      )}
    />
  );
}

export function LoadingState({
  label = 'Memuat data...',
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-center',
        fullScreen ? 'min-h-screen bg-app px-4 text-ink' : 'rounded-xl border border-line bg-surface px-4 py-12',
      )}
    >
      <LoadingSpinner size="lg" label={label} />
      <p className="text-sm font-medium text-ink-muted">{label}</p>
    </div>
  );
}

export function InlineFetchingBadge({ label = 'Memperbarui data...' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-muted">
      <LoadingSpinner size="sm" label={label} />
      <span>{label}</span>
    </span>
  );
}
