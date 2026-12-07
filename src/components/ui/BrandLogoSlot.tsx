import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Camera, RotateCcw, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { extractLogoErrorMessage, useBrandLogo } from '@/lib/brandLogo';
import { cn } from '@/lib/utils';

type BrandLogoSize = 'sm' | 'md' | 'lg';

interface BrandLogoSlotProps {
  size?: BrandLogoSize;
  editable?: boolean;
  authenticated?: boolean;
  showCameraBadge?: boolean;
}

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'h-8 w-8 rounded-lg text-xs',
  md: 'h-9 w-9 rounded-lg text-sm',
  lg: 'h-12 w-12 rounded-xl text-lg',
};

function BrandBadgeVisual({
  isShopeeConnected,
  logoUrl,
  initials,
  brandName,
  size,
  hoverHint,
}: {
  isShopeeConnected: boolean;
  logoUrl: string | null;
  initials: string;
  brandName: string;
  size: BrandLogoSize;
  hoverHint?: boolean;
}) {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  if (!isShopeeConnected) {
    return (
      <span
        data-brand-state="unconnected-blank"
        aria-hidden="true"
        className={cn(
          'relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-600 to-emerald-800 shadow-xs',
          SIZE_CLASSES[size],
        )}
      />
    );
  }

  const displayableLogo = logoUrl && failedLogoUrl !== logoUrl ? logoUrl : null;

  return (
    <span
      data-brand-state="connected-shop"
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden font-bold shadow-xs transition-transform duration-150',
        SIZE_CLASSES[size],
        displayableLogo
          ? 'border border-line bg-surface'
          : 'bg-gradient-to-br from-emerald-600 to-emerald-800 text-white',
        hoverHint && 'motion-safe:group-hover/logo:scale-105',
      )}
    >
      {displayableLogo ? (
        <img
          src={displayableLogo}
          alt={`Logo Toko ${brandName}`}
          onError={() => setFailedLogoUrl(displayableLogo)}
          className="h-full w-full object-cover"
        />
      ) : (
        initials
      )}

      {hoverHint && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/45 text-white opacity-0 transition-opacity duration-150 group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100"
        >
          <Camera className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        </span>
      )}
    </span>
  );
}

/** Top-left store brand badge synced with Shopee profile logo + optional user override when connected. */
export function BrandLogoSlot({
  size = 'md',
  editable = true,
  authenticated = editable,
  showCameraBadge = false,
}: BrandLogoSlotProps) {
  const {
    isShopeeConnected,
    brandLogo,
    shopeeLogoUrl,
    isCustomLogo,
    displayName,
    initials,
    isUploading,
    isResetting,
    uploadLogo,
    resetLogo,
  } = useBrandLogo(authenticated);

  const canEdit = editable && isShopeeConnected;

  const [menuOpen, setMenuOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const busy = isUploading || isResetting;

  const closeMenu = useCallback((restoreFocus = false) => {
    setMenuOpen(false);
    setDragging(false);
    setErrorMsg(null);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!menuOpen || !canEdit) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        closeMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeMenu(true);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [canEdit, closeMenu, menuOpen]);

  const handleSelectedFile = async (file: File | undefined) => {
    if (!file || busy || !canEdit) return;
    setErrorMsg(null);
    try {
      await uploadLogo(file);
      setStatusAnnouncement('Foto logo toko berhasil disimpan.');
      closeMenu(true);
    } catch (err: unknown) {
      setErrorMsg(extractLogoErrorMessage(err));
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    void handleSelectedFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busy || !canEdit) return;
    const file = event.dataTransfer.files?.[0];
    void handleSelectedFile(file);
  };

  const handleReset = async () => {
    if (busy || !canEdit) return;
    setErrorMsg(null);
    try {
      await resetLogo();
      setStatusAnnouncement(
        shopeeLogoUrl
          ? 'Logo toko dikembalikan ke logo akun Shopee.'
          : `Logo toko dikembalikan ke inisial ${initials}.`,
      );
      closeMenu(true);
    } catch (err: unknown) {
      setErrorMsg(extractLogoErrorMessage(err));
    }
  };

  if (!canEdit) {
    return (
      <span
        title={
          editable && !isShopeeConnected
            ? 'Hubungkan akun Shopee di Pengaturan untuk mengganti foto logo'
            : undefined
        }
        className="inline-flex shrink-0 items-center"
      >
        <BrandBadgeVisual
          isShopeeConnected={isShopeeConnected}
          logoUrl={brandLogo}
          initials={initials}
          brandName={displayName}
          size={size}
        />
      </span>
    );
  }

  const activeStatusText = isCustomLogo
    ? 'Foto kustom aktif'
    : brandLogo
      ? 'Logo akun Shopee aktif'
      : `Inisial default (${initials})`;

  const resetButtonLabel = shopeeLogoUrl ? 'Reset ke Shopee' : `Reset ${initials}`;
  const resetTooltip = shopeeLogoUrl
    ? 'Hapus foto kustom dan kembalikan ke logo akun Shopee'
    : `Hapus foto kustom dan kembalikan ke ${initials}`;

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0 items-center">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setErrorMsg(null);
          setMenuOpen((prev) => !prev);
        }}
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        aria-label={
          brandLogo
            ? `Ubah atau atur ulang foto logo ${displayName}`
            : `Upload foto ke kotak logo ${displayName}`
        }
        title={brandLogo ? 'Klik untuk ganti atau atur ulang foto logo' : 'Klik untuk upload foto logo'}
        className="group/logo relative inline-flex shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
      >
        <BrandBadgeVisual
          isShopeeConnected
          logoUrl={brandLogo}
          initials={initials}
          brandName={displayName}
          size={size}
          hoverHint
        />
        {showCameraBadge && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full border border-line bg-surface text-ink-muted shadow-xs transition-colors duration-150 group-hover/logo:border-emerald-500/50 group-hover/logo:text-emerald-600"
          >
            <Camera className="h-2.5 w-2.5" />
          </span>
        )}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        aria-label="Pilih file foto logo"
        className="sr-only"
        onChange={handleFileInputChange}
      />

      <span className="sr-only" aria-live="polite">
        {statusAnnouncement}
      </span>

      {menuOpen && (
        <div
          role="dialog"
          aria-label="Pengaturan Foto Logo Toko"
          onDragOver={(event) => {
            event.preventDefault();
            if (!dragging) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            'gf-modal-panel absolute top-full left-0 z-50 mt-2 w-60 max-w-[calc(100vw-2.5rem)] rounded-xl border bg-surface p-3 text-left shadow-xl transition-colors',
            dragging ? 'border-dashed border-emerald-500 bg-emerald-500/5' : 'border-line',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">Foto Logo Toko</p>
            <button
              type="button"
              onClick={() => closeMenu(true)}
              aria-label="Tutup panel foto logo"
              className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <BrandBadgeVisual
              isShopeeConnected
              logoUrl={brandLogo}
              initials={initials}
              brandName={displayName}
              size="lg"
            />
            <div className="min-w-0 text-xs">
              <p className="font-medium text-ink">{activeStatusText}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                JPG, PNG, atau WebP (maks. 5 MB). Otomatis dipotong persegi.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-rose-500/30 bg-tone-danger-bg px-2.5 py-2 text-xs text-tone-danger-ink"
            >
              {errorMsg}
            </div>
          )}

          {busy ? (
            <div className="mt-3 flex items-center justify-center rounded-lg border border-line bg-subtle px-3 py-2 text-xs text-ink-muted">
              <LoadingSpinner
                size="sm"
                label={
                  isUploading
                    ? 'Mengunggah foto...'
                    : shopeeLogoUrl
                      ? 'Mengembalikan ke logo Shopee...'
                      : `Mengembalikan ${initials}...`
                }
              />
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="primary"
                className="min-h-8 flex-1 px-2.5 py-1.5 text-xs"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {brandLogo ? 'Ganti Foto' : 'Upload Foto'}
              </Button>
              {isCustomLogo && (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-8 px-2.5 py-1.5 text-xs"
                  onClick={() => void handleReset()}
                  title={resetTooltip}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {resetButtonLabel}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
