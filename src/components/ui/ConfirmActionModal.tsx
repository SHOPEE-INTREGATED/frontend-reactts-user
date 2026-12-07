import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

interface ConfirmActionModalProps {
  open: boolean;
  ariaLabel: string;
  warningPrefix?: string;
  message: ReactNode;
  details?: ReactNode;
  cancelLabel?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Shared accessible confirmation modal for actions that sync changes to Shopee. */
export function ConfirmActionModal({
  open,
  ariaLabel,
  warningPrefix = 'Perhatian:',
  message,
  details,
  cancelLabel = 'Tidak',
  confirmLabel = 'Lanjutkan',
  onCancel,
  onConfirm,
}: ConfirmActionModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
    >
      <Card className="gf-modal-panel w-full max-w-md border-amber-500/40 shadow-xl">
        <CardContent className="space-y-4 text-sm text-ink">
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-tone-warning-bg p-3 text-xs text-tone-warning-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <strong>{warningPrefix}</strong> {message}
            </div>
          </div>
          {details && <p className="text-xs text-ink-muted">{details}</p>}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="outline" onClick={onCancel}>
              {cancelLabel}
            </Button>
            <Button type="button" onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
