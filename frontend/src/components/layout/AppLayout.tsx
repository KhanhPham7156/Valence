import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Repeat,
  Settings,
  Shield,
  Sun,
  Tags,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { prefetchRoute } from '@/app/routePrefetch';
import { Button, ValenceLogo } from '@/components/ui';
import { authApi } from '@/features/auth/api/authApi';
import { useTranslation } from '@/i18n';
import { resolveAvatarUrl } from '@/lib/avatar';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';
import {
  getVisibleNavItems,
  type NavIconKey,
  type NavItemConfig,
} from './navigation';
import { ShortcutsHelpModal } from './ShortcutsHelpModal';

const NAV_ICON_MAP: Record<NavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  transactions: ArrowLeftRight,
  accounts: Wallet,
  budgets: PiggyBank,
  recurring: Repeat,
  categories: Tags,
  settings: Settings,
  admin: Shield,
};

const OVERVIEW_PATHS = new Set(['/', '/transactions', '/accounts']);
const PLANNING_PATHS = new Set(['/budgets', '/recurring', '/categories']);
const FOOTER_PATHS = new Set(['/settings', '/admin']);

function getUserInitials(name?: string, email?: string): string {
  const source = name?.trim() || email?.trim() || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

interface SidebarNavItemProps {
  item: NavItemConfig;
  isMobile?: boolean;
  onNavigate?: () => void;
}

function SidebarNavItem({
  item,
  isMobile = false,
  onNavigate,
}: SidebarNavItemProps) {
  const { t } = useTranslation();
  const Icon = NAV_ICON_MAP[item.icon];
  const queryClient = useQueryClient();
  const handlePrefetch = useCallback(() => {
    prefetchRoute(queryClient, item.to);
  }, [queryClient, item.to]);

  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      onMouseEnter={handlePrefetch}
      onFocus={handlePrefetch}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors duration-180 cursor-pointer',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          isMobile ? 'min-h-11' : 'min-h-8',
          isActive
            ? 'bg-muted text-foreground font-medium'
            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
        )
      }
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{t(item.labelKey)}</span>
    </NavLink>
  );
}

interface SidebarSectionsProps {
  navItems: readonly NavItemConfig[];
  userDisplayName?: string;
  userEmail?: string;
  userAvatarUrl?: string | null;
  loggingOut: boolean;
  isMobile?: boolean;
  onNavigate?: () => void;
  onLogout: () => void;
}

function SidebarSections({
  navItems,
  userDisplayName,
  userEmail,
  userAvatarUrl,
  loggingOut,
  isMobile = false,
  onNavigate,
  onLogout,
}: SidebarSectionsProps) {
  const { t } = useTranslation();
  const [avatarError, setAvatarError] = useState(false);
  const overviewItems = navItems.filter((item) => OVERVIEW_PATHS.has(item.to));
  const planningItems = navItems.filter((item) => PLANNING_PATHS.has(item.to));
  const footerItems = navItems.filter((item) => FOOTER_PATHS.has(item.to));
  const initials = getUserInitials(userDisplayName, userEmail);
  const resolvedAvatar = resolveAvatarUrl(userAvatarUrl);

  useEffect(() => {
    setAvatarError(false);
  }, [resolvedAvatar]);

  return (
    <>
      <nav
        aria-label={isMobile ? t('nav.mobileNav') : t('nav.sidebarNav')}
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        <div>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('nav.overview')}
          </p>
          <div className="space-y-0.5">
            {overviewItems.map((item) => (
              <SidebarNavItem
                key={item.to}
                item={item}
                isMobile={isMobile}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('nav.planning')}
          </p>
          <div className="space-y-0.5">
            {planningItems.map((item) => (
              <SidebarNavItem
                key={item.to}
                item={item}
                isMobile={isMobile}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      </nav>

      <div className="space-y-3 border-t border-border p-3">
        {footerItems.length > 0 && (
          <div className="space-y-0.5">
            {footerItems.map((item) => (
              <SidebarNavItem
                key={item.to}
                item={item}
                isMobile={isMobile}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-foreground"
            >
              {resolvedAvatar && !avatarError ? (
                <img
                  src={resolvedAvatar}
                  alt=""
                  className="size-full object-cover"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                initials
              )}
            </span>
            <div className="min-w-0">
              {userDisplayName && (
                <p className="truncate text-sm font-medium leading-tight text-foreground">
                  {userDisplayName}
                </p>
              )}
              {userEmail && (
                <p className="truncate text-xs leading-tight text-muted-foreground">
                  {userEmail}
                </p>
              )}
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            loading={loggingOut}
            onClick={onLogout}
            aria-label={t('nav.logout')}
            title={t('nav.logout')}
            className={cn(
              'shrink-0 text-muted-foreground hover:enabled:bg-expense-subtle hover:enabled:text-expense',
              isMobile
                ? 'min-h-11 min-w-11'
                : 'min-h-9 min-w-9 size-9 sm:min-h-9 sm:min-w-9',
            )}
          >
            <LogOut className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </>
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  );
}

export function AppLayout() {
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const wasMobileOpenRef = useRef(false);

  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const logout = useAuthStore((state) => state.logout);

  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);

  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const navItems = useMemo(() => getVisibleNavItems(user), [user]);

  // Close mobile drawer when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Manage focus, Tab trap, background inertness & Escape key for the mobile drawer
  useEffect(() => {
    const root = document.getElementById('root');

    if (mobileMenuOpen) {
      wasMobileOpenRef.current = true;
      if (root) {
        root.setAttribute('inert', '');
      }
      const frame = requestAnimationFrame(() => {
        mobileCloseRef.current?.focus();
      });

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          setMobileMenuOpen(false);
          return;
        }

        if (event.key !== 'Tab') return;
        const drawer = mobileDrawerRef.current;
        if (!drawer) return;

        const focusables = Array.from(
          drawer.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.isConnected && el.getClientRects().length > 0);

        if (focusables.length === 0) {
          event.preventDefault();
          drawer.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !drawer.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !drawer.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      };

      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleKeyDown, true);
      return () => {
        cancelAnimationFrame(frame);
        if (root) {
          root.removeAttribute('inert');
        }
        document.body.style.overflow = '';
        document.removeEventListener('keydown', handleKeyDown, true);
      };
    }

    if (wasMobileOpenRef.current) {
      wasMobileOpenRef.current = false;
      mobileTriggerRef.current?.focus();
    }
    return undefined;
  }, [mobileMenuOpen]);

  // Global `?` (Help) and `N` (Add Transaction) shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        isEditableTarget(event.target) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      if (event.key === '?') {
        event.preventDefault();
        setHelpOpen((prev) => !prev);
        return;
      }

      if (
        (event.key === 'n' || event.key === 'N') &&
        !mobileMenuOpen &&
        !helpOpen &&
        !document.querySelector('[role="dialog"]') &&
        location.pathname !== '/transactions'
      ) {
        event.preventDefault();
        navigate('/transactions?new=1');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [helpOpen, location.pathname, mobileMenuOpen, navigate]);

  const handleLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Best-effort server revocation; always clear local session.
    } finally {
      queryClient.clear();
      logout();
      setLoggingOut(false);
      navigate('/login', { replace: true });
    }
  }, [queryClient, refreshToken, logout, navigate]);

  const userDisplayName = user?.fullName?.trim() || user?.username || user?.email;

  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      {/* Skip to main content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-accent focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        {t('nav.skipToMain')}
      </a>

      {/* Sticky 228px Desktop Sidebar */}
      <aside
        aria-label={t('nav.primaryNav')}
        className="hidden shrink-0 border-r border-border bg-card lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[228px] lg:flex-col"
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <span className="flex size-8 items-center justify-center rounded-md bg-accent text-on-accent shadow-sm">
            <ValenceLogo className="size-5" />
          </span>
          <span className="truncate text-sm font-semibold tracking-tight text-foreground">
            Valence
          </span>
        </div>

        <SidebarSections
          navItems={navItems}
          userDisplayName={userDisplayName}
          userEmail={user?.email}
          userAvatarUrl={user?.avatarUrl}
          loggingOut={loggingOut}
          onLogout={handleLogout}
        />
      </aside>

      {/* Main Column: Topbar + Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              ref={mobileTriggerRef}
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              className="lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </Button>
            <span className="text-sm font-semibold tracking-tight text-foreground lg:hidden">
              Valence
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setHelpOpen(true)}
              leftIcon={<HelpCircle />}
              kbd="?"
              aria-label={t('nav.helpAria')}
            >
              <span className="hidden sm:inline">{t('nav.help')}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? t('nav.switchToLight')
                  : t('nav.switchToDark')
              }
              aria-pressed={theme === 'dark'}
              title={
                theme === 'dark'
                  ? t('nav.switchToLight')
                  : t('nav.switchToDark')
              }
            >
              {theme === 'dark' ? (
                <Sun className="size-4" aria-hidden="true" />
              ) : (
                <Moon className="size-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </header>

        {/* Accessible Mobile Slide-Over Drawer (portaled so #root inert does not lock it) */}
        {mobileMenuOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-40 flex lg:hidden"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setMobileMenuOpen(false);
                }
              }}
            >
              <div
                className="fixed inset-0 bg-backdrop backdrop-blur-[2px]"
                aria-hidden="true"
                onClick={() => setMobileMenuOpen(false)}
              />
              <div
                ref={mobileDrawerRef}
                id="mobile-nav-drawer"
                role="dialog"
                aria-modal="true"
                aria-label={t('nav.navMenu')}
                tabIndex={-1}
                className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-xl outline-none"
              >
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-md bg-accent text-on-accent">
                    <ValenceLogo className="size-5" />
                  </span>
                  <span className="text-sm font-semibold tracking-tight text-foreground">
                    Valence
                  </span>
                </div>
                <Button
                  ref={mobileCloseRef}
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={t('nav.closeMenu')}
                >
                  <X className="size-5" aria-hidden="true" />
                </Button>
              </div>

              <SidebarSections
                navItems={navItems}
                userDisplayName={userDisplayName}
                userEmail={user?.email}
                userAvatarUrl={user?.avatarUrl}
                loggingOut={loggingOut}
                isMobile
                onNavigate={() => setMobileMenuOpen(false)}
                onLogout={handleLogout}
              />
            </div>
          </div>,
            document.body,
          )}

        {/* Main Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 outline-none sm:p-6 lg:p-8"
        >
          <Outlet />
        </main>
      </div>

      <ShortcutsHelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
