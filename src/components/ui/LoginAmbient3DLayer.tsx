import { useState } from 'react';
import { cn } from '@/lib/utils';

type ParticleMotion = 'updown' | 'leftright' | 'cross-a' | 'cross-b' | 'weave';
type ParticleSize = 'xs' | 'sm' | 'md';
type ParticleKind = 'text' | 'logo';

interface Ambient3DParticle {
  id: number;
  top: string;
  left: string;
  motion: ParticleMotion;
  kind: ParticleKind;
  size: ParticleSize;
  opacity: number;
  duration: number;
  delay: number;
}

const MOTION_CLASSES: Record<ParticleMotion, string> = {
  updown: 'gf-3d-motion-updown',
  leftright: 'gf-3d-motion-leftright',
  'cross-a': 'gf-3d-motion-cross-a',
  'cross-b': 'gf-3d-motion-cross-b',
  weave: 'gf-3d-motion-weave',
};

const TEXT_SIZE_CLASSES: Record<ParticleSize, string> = {
  xs: 'text-[10px]',
  sm: 'text-xs',
  md: 'text-sm',
};

const TILE_SIZE_CLASSES: Record<ParticleSize, string> = {
  xs: 'h-5 w-5 rounded-md text-[9px]',
  sm: 'h-6 w-6 rounded-lg text-[10px]',
  md: 'h-7 w-7 rounded-lg text-[11px]',
};

// Carefully distributed positions, mixed sizes, and crisscrossing 3D paths with negative phase offsets.
const AMBIENT_3D_PARTICLES: Ambient3DParticle[] = [
  { id: 1, top: '7%', left: '7%', motion: 'cross-a', kind: 'text', size: 'sm', opacity: 0.72, duration: 15, delay: -3 },
  { id: 2, top: '12%', left: '22%', motion: 'updown', kind: 'logo', size: 'sm', opacity: 0.78, duration: 13, delay: -8 },
  { id: 3, top: '8%', left: '42%', motion: 'leftright', kind: 'text', size: 'xs', opacity: 0.6, duration: 17, delay: -5 },
  { id: 4, top: '10%', left: '66%', motion: 'cross-b', kind: 'text', size: 'md', opacity: 0.76, duration: 14, delay: -11 },
  { id: 5, top: '7%', left: '84%', motion: 'weave', kind: 'logo', size: 'xs', opacity: 0.7, duration: 16, delay: -2 },
  { id: 6, top: '21%', left: '13%', motion: 'leftright', kind: 'text', size: 'md', opacity: 0.78, duration: 18, delay: -9 },
  { id: 7, top: '24%', left: '31%', motion: 'cross-b', kind: 'text', size: 'xs', opacity: 0.56, duration: 13, delay: -4 },
  { id: 8, top: '22%', left: '54%', motion: 'updown', kind: 'logo', size: 'md', opacity: 0.65, duration: 19, delay: -12 },
  { id: 9, top: '20%', left: '77%', motion: 'cross-a', kind: 'text', size: 'sm', opacity: 0.74, duration: 15, delay: -6 },
  { id: 10, top: '28%', left: '89%', motion: 'updown', kind: 'text', size: 'xs', opacity: 0.62, duration: 12, delay: -10 },
  { id: 11, top: '37%', left: '6%', motion: 'weave', kind: 'logo', size: 'md', opacity: 0.8, duration: 16, delay: -7 },
  { id: 12, top: '42%', left: '19%', motion: 'cross-a', kind: 'text', size: 'sm', opacity: 0.7, duration: 14, delay: -13 },
  { id: 13, top: '38%', left: '82%', motion: 'cross-b', kind: 'logo', size: 'sm', opacity: 0.76, duration: 17, delay: -1 },
  { id: 14, top: '46%', left: '91%', motion: 'leftright', kind: 'text', size: 'sm', opacity: 0.68, duration: 15, delay: -8 },
  { id: 15, top: '55%', left: '11%', motion: 'updown', kind: 'text', size: 'xs', opacity: 0.64, duration: 13, delay: -5 },
  { id: 16, top: '59%', left: '26%', motion: 'cross-b', kind: 'logo', size: 'xs', opacity: 0.72, duration: 18, delay: -14 },
  { id: 17, top: '56%', left: '74%', motion: 'weave', kind: 'text', size: 'md', opacity: 0.74, duration: 16, delay: -4 },
  { id: 18, top: '63%', left: '86%', motion: 'cross-a', kind: 'text', size: 'xs', opacity: 0.66, duration: 12, delay: -9 },
  { id: 19, top: '71%', left: '8%', motion: 'cross-b', kind: 'text', size: 'md', opacity: 0.76, duration: 19, delay: -6 },
  { id: 20, top: '74%', left: '23%', motion: 'leftright', kind: 'text', size: 'sm', opacity: 0.68, duration: 14, delay: -11 },
  { id: 21, top: '72%', left: '47%', motion: 'cross-a', kind: 'logo', size: 'xs', opacity: 0.58, duration: 17, delay: -3 },
  { id: 22, top: '76%', left: '68%', motion: 'updown', kind: 'text', size: 'sm', opacity: 0.72, duration: 15, delay: -12 },
  { id: 23, top: '79%', left: '83%', motion: 'weave', kind: 'logo', size: 'md', opacity: 0.78, duration: 16, delay: -7 },
  { id: 24, top: '86%', left: '14%', motion: 'updown', kind: 'logo', size: 'sm', opacity: 0.74, duration: 13, delay: -2 },
  { id: 25, top: '88%', left: '34%', motion: 'cross-a', kind: 'text', size: 'xs', opacity: 0.62, duration: 16, delay: -10 },
  { id: 26, top: '85%', left: '56%', motion: 'leftright', kind: 'text', size: 'md', opacity: 0.7, duration: 18, delay: -5 },
  { id: 27, top: '89%', left: '75%', motion: 'cross-b', kind: 'text', size: 'xs', opacity: 0.64, duration: 14, delay: -8 },
  { id: 28, top: '48%', left: '72%', motion: 'updown', kind: 'logo', size: 'sm', opacity: 0.62, duration: 20, delay: -15 },
];

interface LoginAmbient3DLayerProps {
  isShopeeConnected: boolean;
  brandLogo: string | null;
  displayName: string;
  initials: string;
  soft?: boolean;
}

/** Independent crisscrossing 3D particles for stage background (without cursor parallax). */
export function LoginAmbient3DLayer({
  isShopeeConnected,
  brandLogo,
  displayName,
  initials,
  soft = false,
}: LoginAmbient3DLayerProps) {
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null);
  const activeLogoSrc = brandLogo && failedLogoSrc !== brandLogo ? brandLogo : null;

  return (
    <div
      data-testid="login-3d-particle-layer"
      data-layer-tone={soft ? 'soft' : 'standard'}
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden',
        soft && 'gf-workspace-3d-mask opacity-45',
      )}
    >
      {AMBIENT_3D_PARTICLES.map((item) => {
        const showLogoTile = isShopeeConnected && item.kind === 'logo';
        const motionClass = MOTION_CLASSES[item.motion];

        if (showLogoTile) {
          return (
            <div
              key={item.id}
              data-particle-kind="logo"
              style={{
                top: item.top,
                left: item.left,
                opacity: item.opacity,
                animationDuration: `${item.duration}s`,
                animationDelay: `${item.delay}s`,
              }}
              className={cn(
                'gf-login-3d-tile absolute flex items-center justify-center overflow-hidden p-0.5 select-none',
                TILE_SIZE_CLASSES[item.size],
                motionClass,
              )}
            >
              {activeLogoSrc ? (
                <img
                  src={activeLogoSrc}
                  alt=""
                  onError={() => setFailedLogoSrc(activeLogoSrc)}
                  className="h-full w-full rounded-[5px] object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center rounded-[5px] bg-gradient-to-br from-emerald-600 to-emerald-800 font-bold text-white">
                  {initials}
                </span>
              )}
            </div>
          );
        }

        return (
          <span
            key={item.id}
            data-particle-kind="text"
            style={{
              top: item.top,
              left: item.left,
              opacity: item.opacity,
              animationDuration: `${item.duration}s`,
              animationDelay: `${item.delay}s`,
            }}
            className={cn(
              'gf-login-3d-text absolute font-extrabold tracking-wide whitespace-nowrap select-none',
              TEXT_SIZE_CLASSES[item.size],
              motionClass,
            )}
          >
            {displayName}
          </span>
        );
      })}
    </div>
  );
}
