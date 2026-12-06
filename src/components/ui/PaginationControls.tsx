import { Button } from '@/components/ui/Button';

interface PaginationControlsProps {
  currentPage: number;
  lastPage: number;
  total: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

export function PaginationControls({
  currentPage,
  lastPage,
  total,
  itemLabel = 'data',
  onPageChange,
}: PaginationControlsProps) {
  if (total <= 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-ink-muted">
      <span>
        Halaman {currentPage} dari {lastPage} ({total} {itemLabel})
      </span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="min-h-8 px-3 py-1 text-xs"
        >
          Sebelumnya
        </Button>
        <Button
          variant="outline"
          disabled={currentPage >= lastPage}
          onClick={() => onPageChange(currentPage + 1)}
          className="min-h-8 px-3 py-1 text-xs"
        >
          Berikutnya
        </Button>
      </div>
    </div>
  );
}
