import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-subtle text-ink-muted border-line',
  success: 'bg-tone-success-bg text-tone-success-ink border-emerald-500/30',
  warning: 'bg-tone-warning-bg text-tone-warning-ink border-amber-500/30',
  danger: 'bg-tone-danger-bg text-tone-danger-ink border-rose-500/30',
  info: 'bg-tone-info-bg text-tone-info-ink border-sky-500/30',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
