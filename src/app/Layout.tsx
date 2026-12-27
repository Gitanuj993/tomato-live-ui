import React, {useEffect, useRef, useState} from 'react';
import {Link, NavLink, useLocation, useNavigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {
  Activity,
  Bell,
  Bike,
  CreditCard,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react';
import {useApp} from './AppContext';
import {CommandPalette} from '../components/CommandPalette';
import {TomatoLogo} from '../components/Logo';
import {ToastHost} from '../components/ToastHost';
import {APP_ENV_LABEL} from '../lib/env';
import {cn, formatTime} from '../lib/utils';

const NAV_ITEMS = [
  {to: '/', label: 'Overview', icon: LayoutDashboard, end: true},
  {to: '/orders', label: 'Orders', icon: Package},
  {to: '/tracking', label: 'Live Tracking', icon: MapPin},
  {to: '/riders', label: 'Riders', icon: Bike},
  {to: '/payments', label: 'Payments', icon: CreditCard},
  {to: '/support', label: 'Customer Support', icon: MessageSquare},
  {to: '/system', label: 'API & System Health', icon: Activity},
  {to: '/settings', label: 'Settings', icon: Settings},
];

function getBreadcrumb(pathname: string): {section: string; detail?: string} {
  if (pathname === '/') return {section: 'Overview'};
  if (pathname.startsWith('/orders/')) {
    return {section: 'Orders', detail: decodeURIComponent(pathname.replace('/orders/', ''))};
  }
  if (pathname.startsWith('/orders')) return {section: 'Orders'};
  if (pathname.startsWith('/tracking')) return {section: 'Live Tracking'};
  if (pathname.startsWith('/riders')) return {section: 'Riders'};
  if (pathname.startsWith('/payments')) return {section: 'Payments'};
  if (pathname.startsWith('/support')) return {section: 'Customer Support'};
  if (pathname.startsWith('/system')) return {section: 'API & System Health'};
  if (pathname.startsWith('/settings')) return {section: 'Settings'};
  if (pathname.startsWith('/login')) return {section: 'Sign in'};
  return {section: 'Tomato Live'};
}

export function AppLayout({children}: {children: React.ReactNode}) {
  const {
    settings,
    updateSettings,
    repos,
    effectiveApiBaseUrl,
    authSession,
    logout,
    onUnauthorizedHandlerRef,
    notifications,
    markAllNotificationsRead,
    clearNotifications,
    pushToast,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const breadcrumb = getBreadcrumb(location.pathname);

  // Real connectivity check against GET /health (never faked)
  const healthQuery = useQuery({
    queryKey: ['topbar-health', settings.demoMode, effectiveApiBaseUrl],
    queryFn: ({signal}) => repos.system.checkHealth('/health', signal),
    refetchInterval: 30_000,
    retry: false,
    staleTime: 15_000,
  });

  // Wire global 401 handler to clear session & return user after login
  useEffect(() => {
    onUnauthorizedHandlerRef.current = () => {
      const returnTo = encodeURIComponent(location.pathname + location.search);
      logout({silent: true});
      pushToast({
        tone: 'warning',
        title: 'Authentication required (401)',
        description: 'Token was rejected or missing. Sign in or paste a bearer token in Settings.',
      });
      if (!location.pathname.startsWith('/login') && !location.pathname.startsWith('/settings')) {
        navigate(`/login?returnTo=${returnTo}`);
      }
    };
    return () => {
      onUnauthorizedHandlerRef.current = null;
    };
  }, [location.pathname, location.search, logout, navigate, onUnauthorizedHandlerRef, pushToast]);

  // Global Ctrl/Cmd + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close mobile drawer on navigation
  useEffect(() => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  // Outside click closes popovers
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (accountOpen && accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [accountOpen, notifOpen]);

  const apiConnected = healthQuery.data?.ok === true;
  const apiStatusLabel = healthQuery.isLoading
    ? 'Checking'
    : apiConnected
      ? 'Connected'
      : 'Unreachable';

  const renderNav = (collapsed: boolean) => (
    <nav aria-label="Primary navigation" className="flex flex-col gap-0.5 px-2.5 py-3">
      {NAV_ITEMS.map(({to, label, icon: Icon, end}) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          title={collapsed ? label : undefined}
          className={({isActive}) =>
            cn(
              'flex h-9 items-center gap-2.5 rounded-[9px] px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-150',
              isActive
                ? 'bg-surface-hover text-ink'
                : 'text-ink-secondary hover:bg-surface hover:text-ink',
              collapsed && 'justify-center px-0',
            )
          }
        >
          {({isActive}) => (
            <>
              <Icon
                className={cn('h-4 w-4 shrink-0', isActive ? 'text-accent' : 'text-ink-secondary')}
                aria-hidden="true"
              />
              {!collapsed && <span className="truncate">{label}</span>}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen w-full bg-background text-ink">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:shrink-0 border-r border-border bg-surface/60 transition-[width] duration-150',
          sidebarCollapsed ? 'w-[60px]' : 'w-[240px]',
        )}
      >
        <div
          className={cn(
            'flex h-14 items-center border-b border-border px-3',
            sidebarCollapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <Link to="/" className="min-w-0 focus-visible:outline-offset-4">
            <TomatoLogo compact={sidebarCollapsed} />
          </Link>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">{renderNav(sidebarCollapsed)}</div>

        <div className="border-t border-border p-2.5">
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              className="flex h-8 w-full items-center justify-center rounded-[8px] text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <div className="px-2 py-1 text-[11px] text-ink-muted leading-4">
              <p className="font-medium text-ink-secondary">OpenAPI v0.1.0</p>
              <p className="truncate">14 endpoints · Local registry</p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[260px] flex-col border-r border-border bg-surface-elevated overlay-shadow">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <Link to="/" onClick={() => setMobileMenuOpen(false)}>
                <TomatoLogo />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-ink-secondary hover:bg-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNav(false)}</div>
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {settings.demoMode && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-warning-border bg-warning-bg px-4 py-1.5 text-[12px] text-warning"
          >
            <div className="flex items-center gap-2 font-medium">
              <span className="font-mono text-[11px] font-semibold tracking-wide">DEMO DATA</span>
              <span aria-hidden="true">·</span>
              <span>Viewing isolated read-only fixtures. Write requests are disabled.</span>
            </div>
            <button
              type="button"
              onClick={() => updateSettings({demoMode: false})}
              className="font-medium underline underline-offset-2 hover:opacity-80 whitespace-nowrap"
            >
              Exit demo mode
            </button>
          </div>
        )}

        {/* Top bar */}
        <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/95 backdrop-blur px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface hover:text-ink lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <span className="truncate font-semibold text-ink">{breadcrumb.section}</span>
              {breadcrumb.detail && (
                <>
                  <span className="text-ink-muted" aria-hidden="true">/</span>
                  <span className="truncate font-mono text-[12px] text-ink-secondary max-w-[140px] sm:max-w-[260px]">
                    {breadcrumb.detail}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex h-8 items-center gap-2 rounded-[9px] border border-border bg-surface px-2.5 text-[12px] text-ink-secondary hover:border-border-strong hover:text-ink transition-colors whitespace-nowrap"
              aria-label="Open command palette"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Jump or look up...</span>
              <kbd className="ml-1 rounded border border-border bg-surface-elevated px-1 py-0.5 font-mono text-[10px] text-ink-muted">
                ⌘K
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="inline-flex sm:hidden h-8 w-8 items-center justify-center rounded-[9px] border border-border bg-surface text-ink-secondary"
            >
              <Search className="h-3.5 w-3.5" />
            </button>

            <span
              className="hidden md:inline-flex h-7 items-center rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-ink-secondary whitespace-nowrap"
              title="Active build environment"
            >
              {APP_ENV_LABEL}
            </span>

            <Link
              to="/system"
              title={
                healthQuery.data?.error ??
                (healthQuery.data?.latencyMs != null
                  ? `/health responded in ${healthQuery.data.latencyMs}ms`
                  : 'Check backend connectivity')
              }
              className={cn(
                'hidden sm:inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium whitespace-nowrap transition-colors',
                apiConnected
                  ? 'border-success-border bg-success-bg text-success'
                  : 'border-border bg-surface text-ink-secondary hover:text-ink',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  apiConnected ? 'bg-success' : 'bg-ink-muted',
                )}
              />
              <span>{apiStatusLabel}</span>
            </Link>

            {/* Session Notification Center */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setAccountOpen(false);
                }}
                aria-label="Session notifications"
                className="relative flex h-8 w-8 items-center justify-center rounded-[9px] border border-border bg-surface-elevated text-ink-secondary hover:bg-surface hover:text-ink transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent-solid px-1 text-[10px] font-semibold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-10 z-50 w-[300px] sm:w-[340px] rounded-[12px] border border-border bg-surface-elevated popover-shadow">
                  <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">Notifications</p>
                      <p className="text-[11px] text-ink-muted">Events from this session only</p>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-ink-secondary hover:text-ink"
                        >
                          Mark read
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearNotifications}
                          className="text-ink-secondary hover:text-ink"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-border">
                    {notifications.length === 0 ? (
                      <p className="px-3.5 py-6 text-center text-[12px] text-ink-secondary">
                        No session events yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="px-3.5 py-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-[12px] font-medium text-ink">{n.title}</p>
                            <span className="font-mono text-[10px] text-ink-muted tabular-nums shrink-0">
                              {formatTime(n.timestamp)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[12px] text-ink-secondary">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Account / Token menu */}
            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-label="Account and token menu"
                className="flex h-8 items-center gap-1.5 rounded-[9px] border border-border bg-surface-elevated px-2 text-[12px] font-medium text-ink hover:bg-surface transition-colors whitespace-nowrap"
              >
                <User className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                <span className="hidden md:inline max-w-[110px] truncate">
                  {authSession ? authSession.role ?? 'Token set' : 'Guest'}
                </span>
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-10 z-50 w-60 rounded-[12px] border border-border bg-surface-elevated p-1.5 popover-shadow">
                  <div className="border-b border-border px-2.5 py-2">
                    <p className="text-[12px] font-semibold text-ink">
                      {authSession ? authSession.email ?? 'Bearer token active' : 'No token configured'}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {authSession
                        ? authSession.role
                          ? `Role: ${authSession.role}`
                          : 'Manual session token'
                        : 'Optional auth for /api/orders*'}
                    </p>
                  </div>
                  <div className="pt-1 flex flex-col gap-0.5">
                    <Link
                      to="/settings"
                      className="flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[12px] text-ink hover:bg-surface"
                    >
                      <Settings className="h-3.5 w-3.5 text-ink-secondary" />
                      Settings & token
                    </Link>
                    {authSession ? (
                      <button
                        type="button"
                        onClick={() => logout()}
                        className="flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[12px] text-danger hover:bg-danger-bg"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out & clear cache
                      </button>
                    ) : (
                      <Link
                        to="/login"
                        className="flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[12px] text-ink hover:bg-surface"
                      >
                        <LogIn className="h-3.5 w-3.5 text-ink-secondary" />
                        Sign in
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <ToastHost />
    </div>
  );
}
