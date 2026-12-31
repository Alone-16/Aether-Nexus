import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Clock,
  Compass,
  ExternalLink,
  Grid3X3,
  Library,
  Sparkles,
} from 'lucide-react';
import type { AppId, CustomLink, EcosystemApp } from '@shared/types';
import { useNexus } from '@/context/NexusContext';
import { getAppAccentVar, resolveAccentColor, safeHref } from '@/lib/format';
import { NexusLogo } from '@/components/ui/NexusLogo';

function getAppIcon(id: AppId | string) {
  switch (id) {
    case 'codex':
      return Library;
    case 'archive':
      return BookOpen;
    case 'chronicle':
      return Clock;
    case 'tracker':
      return Sparkles;
    case 'nexus':
      return Compass;
    default:
      return ExternalLink;
  }
}

const FALLBACK_CORE_APPS: Array<{
  id: AppId;
  name: string;
  short_name: string;
  tagline: string;
  accent_token: string;
  internal_path: string;
}> = [
  {
    id: 'codex',
    name: 'Aether Codex',
    short_name: 'Codex',
    tagline: 'Library & airing',
    accent_token: '--app-codex',
    internal_path: '/calendar',
  },
  {
    id: 'archive',
    name: 'Aether Archive',
    short_name: 'Archive',
    tagline: 'Guides & events',
    accent_token: '--app-archive',
    internal_path: '/games',
  },
  {
    id: 'chronicle',
    name: 'Aether Chronicle',
    short_name: 'Chronicle',
    tagline: 'Playtime logs',
    accent_token: '--app-chronicle',
    internal_path: '/games',
  },
  {
    id: 'tracker',
    name: 'Aether Tracker',
    short_name: 'Tracker',
    tagline: 'Pulls & pity',
    accent_token: '--app-tracker',
    internal_path: '/games',
  },
];

export function AppSwitcher() {
  const { ecosystem, overview, links } = useNexus();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const coreApps: Array<Partial<EcosystemApp> & { id: AppId; name: string; short_name: string; tagline: string }> =
    ecosystem?.apps?.filter((a) => a.kind === 'core') ?? FALLBACK_CORE_APPS;

  const satellites: CustomLink[] = links.length > 0 ? links : ecosystem?.satellites ?? [];

  const getStatusDot = (appId: AppId): { color: string; label: string } => {
    const src = overview?.sources?.[appId as keyof typeof overview.sources];
    if (src === 'd1') return { color: 'var(--success)', label: 'Connected' };
    if (src === 'sample') return { color: 'var(--warning)', label: 'Sample data' };
    if (src === 'unavailable') return { color: 'var(--muted)', label: 'Unavailable' };
    return { color: getAppAccentVar(appId), label: 'Ready' };
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open Aether app switcher"
        title="Switch Aether app"
        className={`nexus-btn-ghost nexus-touch-target min-h-[38px] min-w-[38px] px-2 ${
          open ? 'bg-[var(--surface-active)] text-[var(--accent)]' : ''
        }`}
      >
        <Grid3X3 size={18} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Aether ecosystem applications"
          className="nexus-popover nexus-animate-in absolute right-0 top-[calc(100%+8px)] z-[var(--z-popover)] w-[min(320px,calc(100vw-1.5rem))] p-3"
        >
          <div className="flex items-center justify-between gap-2 px-1.5 pb-2.5 nexus-hairline-b">
            <div className="flex items-center gap-2">
              <NexusLogo size={20} />
              <span className="text-xs font-semibold text-[var(--text)]">Aether Ecosystem</span>
            </div>
            <Link
              to="/status"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)] transition-colors"
            >
              <Activity size={12} aria-hidden="true" />
              Status
            </Link>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {coreApps.map((app) => {
              const Icon = getAppIcon(app.id);
              const status = getStatusDot(app.id);
              const accent = getAppAccentVar(app.id);
              const extUrl = safeHref(app.url);
              const inner = (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] shrink-0"
                      style={{ color: accent }}
                    >
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: status.color }}
                      title={status.label}
                      aria-label={status.label}
                    />
                  </div>
                  <div className="mt-2.5 min-w-0">
                    <p className="text-xs font-semibold text-[var(--text)] truncate flex items-center gap-1">
                      <span>{app.short_name || app.name}</span>
                      {extUrl && (
                        <ExternalLink size={11} className="text-[var(--muted)] shrink-0" aria-hidden="true" />
                      )}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted)] truncate">{app.tagline}</p>
                  </div>
                </>
              );

              if (extUrl) {
                return (
                  <a
                    key={app.id}
                    href={extUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="group rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface)]/75 p-2.5 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)]"
                  >
                    {inner}
                  </a>
                );
              }

              return (
                <Link
                  key={app.id}
                  to={app.internal_path || '/games'}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="group rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface)]/75 p-2.5 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)]"
                >
                  {inner}
                </Link>
              );
            })}
          </div>

          {satellites.length > 0 && (
            <div className="mt-3 pt-2.5 nexus-hairline-t">
              <p className="px-1.5 pb-1.5 text-[11px] font-medium text-[var(--muted)]">Satellites</p>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {satellites.slice(0, 6).map((sat) => {
                  const href = safeHref(sat.url);
                  if (!href) return null;
                  return (
                    <a
                      key={sat.id}
                      href={href}
                      target="_blank"
                      rel="noreferrer noopener"
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between gap-2 rounded-[var(--nx-radius-md)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: resolveAccentColor(sat.accent, 'var(--app-satellite)') }}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium">{sat.name}</span>
                      </span>
                      <ExternalLink size={12} className="text-[var(--muted)] shrink-0" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-2.5 pt-2 nexus-hairline-t flex items-center justify-between px-1.5">
            <Link
              to="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="text-xs text-[var(--muted)] hover:text-[var(--text)] transition-colors"
            >
              Manage links
            </Link>
            <span className="nexus-kbd">Ctrl K</span>
          </div>
        </div>
      )}
    </div>
  );
}
