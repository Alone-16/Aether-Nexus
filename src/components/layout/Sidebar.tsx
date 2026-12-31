import { NavLink, Link } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gamepad2,
  Home,
  LogOut,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNexus } from '@/context/NexusContext';
import { getAppAccentVar, safeHref } from '@/lib/format';
import { NexusLogo } from '@/components/ui/NexusLogo';

export const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/games', label: 'Games', icon: Gamepad2, end: false },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays, end: false },
  { to: '/status', label: 'Status', icon: Activity, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
] as const;

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }: SidebarProps) {
  const { user, logout } = useAuth();
  const { ecosystem, overview } = useNexus();

  const coreApps =
    ecosystem?.apps?.filter((app) => app.kind === 'core') ?? [
      { id: 'codex' as const, short_name: 'Codex', url: null, internal_path: '/calendar' },
      { id: 'archive' as const, short_name: 'Archive', url: null, internal_path: '/games' },
      { id: 'chronicle' as const, short_name: 'Chronicle', url: null, internal_path: '/games' },
      { id: 'tracker' as const, short_name: 'Tracker', url: null, internal_path: '/games' },
    ];

  const getDotColor = (appId: string): string => {
    const src = overview?.sources?.[appId as keyof typeof overview.sources];
    if (src === 'd1') return 'var(--success)';
    if (src === 'sample') return 'var(--warning)';
    if (src === 'unavailable') return 'var(--muted)';
    return getAppAccentVar(appId);
  };

  const renderContent = (isMobileDrawer: boolean) => {
    const narrow = collapsed && !isMobileDrawer;

    return (
      <div className="flex h-full flex-col bg-[var(--sidebar)]">
        {/* Brand Header */}
        <div
          className={`flex h-[var(--topbar-height)] items-center justify-between nexus-hairline-b shrink-0 ${
            narrow ? 'px-2.5 justify-center' : 'px-4'
          }`}
        >
          <Link
            to="/"
            onClick={isMobileDrawer ? onCloseMobile : undefined}
            className="flex items-center gap-2.5 min-w-0"
            title="Aether Nexus"
          >
            <NexusLogo size={26} className="shrink-0" />
            {!narrow && (
              <div className="min-w-0">
                <p className="font-[var(--font-display)] text-sm font-semibold tracking-tight text-[var(--text)] leading-none truncate">
                  Aether Nexus
                </p>
                <p className="mt-1 text-[11px] text-[var(--muted)] leading-none truncate">
                  Observatory Hub
                </p>
              </div>
            )}
          </Link>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="nexus-btn-ghost nexus-touch-target min-h-[44px] min-w-[44px] p-2"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-6">
          <div className="space-y-1">
            {!narrow && (
              <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[var(--muted)]">
                Workspace
              </p>
            )}
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={narrow ? label : undefined}
                onClick={isMobileDrawer ? onCloseMobile : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-[var(--nx-radius-md)] text-sm font-medium transition-colors min-h-[40px] ${
                    isMobileDrawer ? 'min-h-[44px]' : ''
                  } ${narrow ? 'justify-center px-0' : 'px-2.5'} ${
                    isActive
                      ? 'bg-[var(--surface-active)] text-[var(--accent)] border border-[var(--accent-border)]'
                      : 'text-[var(--text-secondary)] border border-transparent hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`
                }
              >
                <Icon size={17} className="shrink-0" aria-hidden="true" />
                {!narrow && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </div>

          {/* Connected Apps quick list */}
          <div className="space-y-1">
            {!narrow && (
              <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[var(--muted)]">
                Connected apps
              </p>
            )}
            {coreApps.map((app) => {
              const ext = safeHref(app.url);
              const dotColor = getDotColor(app.id);
              const appColor = getAppAccentVar(app.id);
              const sourceLabel =
                overview?.sources?.[app.id as keyof typeof overview.sources] === 'd1'
                  ? 'Live'
                  : overview?.sources?.[app.id as keyof typeof overview.sources] === 'sample'
                    ? 'Sample'
                    : overview?.sources?.[app.id as keyof typeof overview.sources] === 'unavailable'
                      ? 'Unlinked'
                      : 'Ready';

              const content = (
                <>
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: appColor }}
                    aria-hidden="true"
                  />
                  {!narrow && (
                    <>
                      <span className="flex-1 truncate text-xs font-medium">{app.short_name}</span>
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0 opacity-80"
                        style={{ backgroundColor: dotColor }}
                        title={sourceLabel}
                        aria-label={sourceLabel}
                      />
                      {ext && (
                        <ExternalLink
                          size={12}
                          className="text-[var(--muted)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </>
                  )}
                </>
              );

              if (ext) {
                return (
                  <a
                    key={app.id}
                    href={ext}
                    target="_blank"
                    rel="noreferrer noopener"
                    title={`${app.short_name} — ${sourceLabel} (opens externally)`}
                    className={`group flex items-center gap-2.5 rounded-[var(--nx-radius-md)] min-h-[34px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors ${
                      narrow ? 'justify-center px-0' : 'px-2.5'
                    }`}
                  >
                    {content}
                  </a>
                );
              }

              return (
                <Link
                  key={app.id}
                  to={app.internal_path || '/status'}
                  onClick={isMobileDrawer ? onCloseMobile : undefined}
                  title={`${app.short_name} — ${sourceLabel}`}
                  className={`group flex items-center gap-2.5 rounded-[var(--nx-radius-md)] min-h-[34px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors ${
                    narrow ? 'justify-center px-0' : 'px-2.5'
                  }`}
                >
                  {content}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Footer: User & Collapse toggle */}
        <div className="p-2.5 nexus-hairline-t space-y-1.5 shrink-0">
          {user && (
            <div
              className={`flex items-center gap-2.5 rounded-[var(--nx-radius-md)] bg-[var(--surface-well)] border border-[var(--border-subtle)] ${
                narrow ? 'p-1.5 justify-center' : 'px-2.5 py-2'
              }`}
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold shrink-0"
                aria-hidden="true"
              >
                {(user.name || user.email || 'U').slice(0, 1).toUpperCase()}
              </span>
              {!narrow && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[var(--text)] truncate">
                    {user.name || 'Navigator'}
                  </p>
                  <p
                    className="text-[11px] text-[var(--muted)] truncate"
                    data-privacy="blur"
                  >
                    {user.email}
                  </p>
                </div>
              )}
              {!narrow && (
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="nexus-btn-ghost min-h-[30px] min-w-[30px] p-1 text-[var(--muted)] hover:text-[var(--danger)]"
                >
                  <LogOut size={14} />
                </button>
              )}
            </div>
          )}

          {!isMobileDrawer && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="nexus-btn-ghost w-full min-h-[34px] text-xs text-[var(--muted)] hover:text-[var(--text)]"
            >
              {collapsed ? (
                <ChevronRight size={15} aria-hidden="true" />
              ) : (
                <>
                  <ChevronLeft size={15} aria-hidden="true" />
                  <span className="flex-1 text-left">Collapse</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        style={{
          width: collapsed ? 'var(--sidebar-collapsed-width)' : 'var(--sidebar-width)',
        }}
        className="hidden md:block fixed inset-y-0 left-0 z-[var(--z-sticky)] nexus-hairline-r transition-[width] duration-200 ease-out"
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[var(--z-drawer)] md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[var(--scrim)] backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[var(--drawer-width)] max-w-[85vw] h-full nexus-hairline-r">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
