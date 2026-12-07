import { useRef, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router';
import {
  BarChart3,
  Calculator,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingBag,
  Sun,
  X,
} from 'lucide-react';
import { BrandLogoSlot } from '@/components/ui/BrandLogoSlot';
import { InteractiveStageBackdrop } from '@/components/ui/InteractiveStageBackdrop';
import { useAuth } from '@/context/useAuth';
import { useTheme } from '@/context/useTheme';
import { useBrandLogo } from '@/lib/brandLogo';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/orders', label: 'Order & Resi', icon: ShoppingBag },
  { to: '/products', label: 'Produk dan Penjualan', icon: Package },
  { to: '/pricing', label: 'Perhitungan HPP', icon: Calculator },
  { to: '/analytics', label: 'Grafik Strategi', icon: BarChart3 },
  { to: '/expenses', label: 'Biaya & Iklan', icon: Receipt },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function SidebarNavList({ onItemClick }: { onItemClick?: () => void }) {
  return (
    <ul className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              onClick={onItemClick}
              className={({ isActive }) =>
                cn(
                  'group flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-150',
                  isActive
                    ? 'border-l-4 border-emerald-600 bg-accent-soft font-semibold text-accent-ink shadow-2xs'
                    : 'text-ink-muted hover:bg-hover hover:text-ink',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0 transition-transform duration-150 motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
}

export function AppLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const { isShopeeConnected, brandLogo, displayName, initials } = useBrandLogo(true);
  const { resolvedTheme, toggleTheme, sidebarHidden, toggleSidebar } = useTheme();
  const navigate = useNavigate();
  const drawerRef = useRef<HTMLDialogElement | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const openMobileDrawer = () => {
    drawerRef.current?.showModal();
    setDrawerOpen(true);
  };

  const closeMobileDrawer = () => {
    drawerRef.current?.close();
    setDrawerOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-app text-ink">
      <a href="#main-content" className="skip-link visually-hidden">
        Lewati ke konten utama
      </a>

      {/* Desktop Left Sidebar */}
      {!sidebarHidden && (
        <aside
          id="desktop-sidebar"
          aria-label="Sidebar Navigasi"
          className="hidden w-64 shrink-0 flex-col border-r border-line bg-sidebar transition-colors duration-200 lg:flex"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <BrandLogoSlot size="md" showCameraBadge />
              <NavLink to="/" className="font-semibold text-ink transition-colors hover:text-emerald-700 dark:hover:text-emerald-400">
                <span className="leading-tight">
                  <span className="block text-sm font-bold">{displayName}</span>
                  <span className="block text-[11px] font-normal text-ink-muted">Shopee Seller Hub</span>
                </span>
              </NavLink>
            </div>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Sembunyikan sidebar"
              title="Sembunyikan sidebar"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-hover hover:text-ink"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
            <SidebarNavList />
          </nav>

          <div className="border-t border-line p-3">
            <div className="mb-2 flex items-center justify-between rounded-lg border border-line/70 bg-surface/80 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink">{user?.name}</p>
                <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-medium text-ink transition-all duration-150 hover:bg-hover motion-safe:active:scale-[0.985]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>
      )}

      {/* Mobile Modal Navigation Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        aria-label="Menu Navigasi"
        onCancel={() => setDrawerOpen(false)}
        onClick={(e) => {
          if (e.target === drawerRef.current) {
            closeMobileDrawer();
          }
        }}
        className="mobile-drawer lg:hidden"
      >
        <div className="flex h-full min-h-screen w-72 max-w-[82vw] flex-col border-r border-line bg-sidebar text-ink shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <BrandLogoSlot size="sm" showCameraBadge />
              <span className="text-sm font-bold text-ink">{displayName}</span>
            </div>
            <button
              type="button"
              autoFocus
              onClick={closeMobileDrawer}
              aria-label="Tutup menu navigasi"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-3 py-4">
            <SidebarNavList onItemClick={closeMobileDrawer} />
          </nav>

          <div className="border-t border-line p-3">
            <button
              type="button"
              onClick={() => {
                closeMobileDrawer();
                void handleLogout();
              }}
              className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-hover"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar ({user?.name})</span>
            </button>
          </div>
        </div>
      </dialog>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-navbar shadow-2xs backdrop-blur-md transition-colors duration-200">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              {/* Mobile drawer trigger */}
              <button
                type="button"
                onClick={openMobileDrawer}
                aria-expanded={drawerOpen}
                aria-controls="mobile-nav-drawer"
                aria-label="Buka menu navigasi"
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-line-input bg-surface text-ink transition-colors duration-150 hover:bg-hover lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              {/* Desktop sidebar show/hide button */}
              <button
                type="button"
                onClick={toggleSidebar}
                aria-expanded={!sidebarHidden}
                aria-controls="desktop-sidebar"
                aria-label={sidebarHidden ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
                className="hidden min-h-10 items-center gap-2 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-hover lg:inline-flex"
              >
                {sidebarHidden ? (
                  <>
                    <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Tampilkan Sidebar</span>
                  </>
                ) : (
                  <>
                    <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                    <span>Sembunyikan Sidebar</span>
                  </>
                )}
              </button>

              {sidebarHidden && (
                <div className="hidden items-center gap-2 lg:inline-flex">
                  <BrandLogoSlot size="sm" />
                  <NavLink to="/" className="font-semibold text-ink transition-colors hover:text-emerald-700 dark:hover:text-emerald-400">
                    <span className="text-sm font-bold">{displayName}</span>
                  </NavLink>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={resolvedTheme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
                className="group inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-medium text-ink transition-all duration-150 hover:bg-hover motion-safe:active:scale-[0.985]"
              >
                {resolvedTheme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400 transition-transform duration-200 motion-safe:group-hover:rotate-12" aria-hidden="true" />
                    <span className="hidden sm:inline">Mode Terang</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-slate-700 transition-transform duration-200 motion-safe:group-hover:-rotate-12" aria-hidden="true" />
                    <span className="hidden sm:inline">Mode Gelap</span>
                  </>
                )}
              </button>

              {sidebarHidden && (
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="hidden min-h-10 items-center gap-1.5 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-hover lg:inline-flex"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <InteractiveStageBackdrop
          variant="workspace"
          isShopeeConnected={isShopeeConnected}
          brandLogo={brandLogo}
          displayName={displayName}
          initials={initials}
          className="flex flex-1 flex-col"
        >
          <main id="main-content" className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 id="page-title" tabIndex={-1} className="text-2xl font-bold tracking-tight text-ink">
                  {title}
                </h1>
                {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
              </div>
              {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            </div>
            {children}
          </main>
        </InteractiveStageBackdrop>
      </div>
    </div>
  );
}
