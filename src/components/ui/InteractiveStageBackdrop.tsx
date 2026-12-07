import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { LoginAmbient3DLayer } from '@/components/ui/LoginAmbient3DLayer';
import { cn } from '@/lib/utils';

interface InteractiveStageBackdropProps {
  variant: 'login' | 'workspace';
  isShopeeConnected: boolean;
  brandLogo: string | null;
  displayName: string;
  initials: string;
  className?: string;
  children: ReactNode;
}

/** Shared gradient backdrop, ambient orbs, cursor spotlight, and independent 3D particles. */
export function InteractiveStageBackdrop({
  variant,
  isShopeeConnected,
  brandLogo,
  displayName,
  initials,
  className,
  children,
}: InteractiveStageBackdropProps) {
  const [spotlightActive, setSpotlightActive] = useState(false);
  const backdropViewportRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleStagePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const viewportEl = backdropViewportRef.current;
    const spotlight = spotlightRef.current;
    if (!viewportEl || !spotlight) return;

    const clientX = event.clientX;
    const clientY = event.clientY;
    if (!spotlightActive) {
      setSpotlightActive(true);
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      const rect = viewportEl.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      spotlight.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      rafRef.current = null;
    });
  };

  const isWorkspace = variant === 'workspace';

  return (
    <div
      data-stage-variant={variant}
      onPointerMove={handleStagePointerMove}
      onPointerLeave={() => setSpotlightActive(false)}
      className={cn('gf-login-stage relative text-ink', className)}
    >
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0',
          isWorkspace ? 'overflow-clip' : 'overflow-hidden',
        )}
      >
        <div
          ref={backdropViewportRef}
          className={cn(
            'overflow-hidden',
            isWorkspace
              ? 'sticky top-16 h-[calc(100vh-4rem)] w-full'
              : 'absolute inset-0',
          )}
        >
          <div className={cn('gf-login-grid absolute inset-0', isWorkspace && 'opacity-70')} />
          <div
            className={cn(
              'gf-login-orb-a gf-login-orb-fill-a absolute -top-24 -left-20 h-80 w-80 rounded-full blur-2xl',
              isWorkspace && 'opacity-65',
            )}
          />
          <div
            className={cn(
              'gf-login-orb-b gf-login-orb-fill-b absolute -right-24 -bottom-24 h-96 w-96 rounded-full blur-2xl',
              isWorkspace && 'opacity-65',
            )}
          />
          <div
            className={cn(
              'gf-login-orb-c gf-login-orb-fill-c absolute top-1/3 left-1/4 h-56 w-56 rounded-full blur-xl',
              isWorkspace && 'opacity-60',
            )}
          />
          <div
            ref={spotlightRef}
            style={{ transform: 'translate3d(50vw, 45vh, 0) translate(-50%, -50%)' }}
            className={cn(
              'gf-login-spotlight absolute top-0 left-0 h-[32rem] w-[32rem] rounded-full transition-opacity duration-300',
              spotlightActive
                ? isWorkspace
                  ? 'opacity-75'
                  : 'opacity-100'
                : isWorkspace
                  ? 'opacity-30'
                  : 'opacity-45',
            )}
          />
          <LoginAmbient3DLayer
            isShopeeConnected={isShopeeConnected}
            brandLogo={brandLogo}
            displayName={displayName}
            initials={initials}
            soft={isWorkspace}
          />
        </div>
      </div>

      {children}
    </div>
  );
}
