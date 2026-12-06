import { Button } from '@/components/ui/Button';

interface InlineNumberEditorProps {
  displayValue: string;
  isEditing: boolean;
  draftValue: string;
  inputAriaLabel: string;
  editButtonAriaLabel?: string;
  inputWidthClass?: string;
  isSaving?: boolean;
  onStartEdit: () => void;
  onDraftChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

/** Shared inline display/edit control that locks values until Edit is clicked, placing Batal directly below Simpan. */
export function InlineNumberEditor({
  displayValue,
  isEditing,
  draftValue,
  inputAriaLabel,
  editButtonAriaLabel,
  inputWidthClass = 'w-24',
  isSaving = false,
  onStartEdit,
  onDraftChange,
  onSave,
  onCancel,
}: InlineNumberEditorProps) {
  if (!isEditing) {
    return (
      <div className="inline-flex items-center justify-center gap-2">
        <span className="font-medium text-ink">{displayValue}</span>
        <Button
          type="button"
          variant="outline"
          aria-label={editButtonAriaLabel}
          onClick={onStartEdit}
          className="min-h-8 px-2.5 py-1 text-xs"
        >
          Edit
        </Button>
      </div>
    );
  }

  return (
    <div className="inline-flex items-start justify-center gap-1.5">
      <input
        type="text"
        inputMode="numeric"
        autoFocus
        aria-label={inputAriaLabel}
        value={draftValue}
        disabled={isSaving}
        onChange={(e) => onDraftChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSave();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          }
        }}
        className={`min-h-8 ${inputWidthClass} rounded-md border border-line-input bg-input px-2 py-1 text-center text-sm text-ink`}
      />
      <div className="flex flex-col items-stretch gap-1">
        <Button
          type="button"
          variant="primary"
          disabled={isSaving}
          loading={isSaving}
          onClick={onSave}
          className="min-h-8 px-2.5 py-1 text-xs"
        >
          Simpan
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isSaving}
          onClick={onCancel}
          className="min-h-7 px-2.5 py-0.5 text-xs"
        >
          Batal
        </Button>
      </div>
    </div>
  );
}
