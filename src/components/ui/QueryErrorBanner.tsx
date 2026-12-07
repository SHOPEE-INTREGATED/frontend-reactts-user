import { Button } from '@/components/ui/Button';

/** Render an accessible alert banner when a data query fails, with an optional retry trigger. */
export function QueryErrorBanner({
  message,
  onRetry,
  className = 'mb-4',
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={`${className} flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-tone-danger-bg px-4 py-3 text-sm text-tone-danger-ink`}
    >
      <span>{message}</span>
      {onRetry && (
        <Button type="button" variant="outline" onClick={onRetry} className="min-h-8 px-3 py-1 text-xs">
          Coba Lagi
        </Button>
      )}
    </div>
  );
}
