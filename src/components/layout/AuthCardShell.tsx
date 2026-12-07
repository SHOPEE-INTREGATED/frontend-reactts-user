import type { ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { BrandLogoSlot } from '@/components/ui/BrandLogoSlot';
import { Card, CardContent } from '@/components/ui/Card';
import { InteractiveStageBackdrop } from '@/components/ui/InteractiveStageBackdrop';
import { useTheme } from '@/context/useTheme';
import { useBrandLogo } from '@/lib/brandLogo';

interface AuthCardShellProps {
  title: string;
  badgeText?: string;
  children: ReactNode;
}

/** Shared public auth layout reusing interactive 3D backdrop, theme toggle, and clean header card. */
export function AuthCardShell({
  title,
  badgeText = 'Admin Portal',
  children,
}: AuthCardShellProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isShopeeConnected, brandLogo, displayName, initials } = useBrandLogo(false);

  return (
    <InteractiveStageBackdrop
      variant="login"
      isShopeeConnected={isShopeeConnected}
      brandLogo={brandLogo}
      displayName={displayName}
      initials={initials}
      className="flex min-h-screen items-center justify-center overflow-hidden px-4 py-12"
    >
      <div className="absolute top-4 right-4 z-10">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={resolvedTheme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-input bg-surface/85 px-3 py-2 text-xs font-medium text-ink shadow-xs backdrop-blur-md transition-colors hover:bg-hover"
        >
          {resolvedTheme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Mode Terang</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span>Mode Gelap</span>
            </>
          )}
        </button>
      </div>

      <main className="gf-modal-panel relative z-10 w-full max-w-md">
        <Card className="gf-login-card overflow-hidden border-line bg-surface/92 backdrop-blur-md">
          <div aria-hidden="true" className="gf-login-accent-bar h-1 w-full" />
          <CardContent className="p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <BrandLogoSlot size="md" editable={false} authenticated={false} />
                <span className="truncate text-sm font-bold text-ink">{displayName}</span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-tone-success-bg px-2.5 py-0.5 text-[11px] font-medium text-tone-success-ink">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse"
                />
                {badgeText}
              </span>
            </div>

            <h1 className="mb-4 text-xl font-bold text-ink">{title}</h1>
            {children}
          </CardContent>
        </Card>
      </main>
    </InteractiveStageBackdrop>
  );
}
