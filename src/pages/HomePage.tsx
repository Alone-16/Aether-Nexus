import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Compass,
  ExternalLink,
  Gamepad2,
  Globe,
  LayoutGrid,
  Lock,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { ViewMode } from '@shared/types';
import { useAuth } from '@/context/AuthContext';
import { useNexus } from '@/context/NexusContext';
import {
  formatHoursCompact,
  formatNumber,
  formatRelativeTime,
  getGreeting,
  safeHref,
} from '@/lib/format';
import { AppNodeCard } from '@/components/deck/AppNodeCard';
import { EmptyState } from '@/components/deck/EmptyState';
import { PinnedStrip } from '@/components/deck/PinnedStrip';
import { StatusBadge } from '@/components/deck/StatusBadge';
import { TodayTimeline } from '@/components/deck/TodayTimeline';
import { ConstellationMap } from '@/components/constellation/ConstellationMap';

function resolveAccentColor(accent: string | null | undefined, fallback = 'var(--accent)'): string {
  if (!accent) return fallback;
  const key = accent.trim().toLowerCase();
  switch (key) {
    case 'cyan':
    case 'blue':
    case 'sky':
      return 'var(--accent)';
    case 'amber':
    case 'gold':
    case 'yellow':
    case 'orange':
      return 'var(--gold)';
    case 'violet':
    case 'purple':
    case 'indigo':
      return 'var(--app-codex)';
    case 'emerald':
    case 'green':
    case 'teal':
      return 'var(--app-chronicle)';
    case 'rose':
    case 'red':
    case 'pink':
      return 'var(--app-tracker)';
    case 'archive':
      return 'var(--app-archive)';
    case 'slate':
    case 'gray':
    case 'satellite':
      return 'var(--app-satellite)';
    default:
      if (key.startsWith('--')) return `var(${key})`;
      if (key.startsWith('var(') || key.startsWith('#') || key.startsWith('rgb') || key.startsWith('hsl')) {
        return accent;
      }
      return fallback;
  }
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

function DeckSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading command deck">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
        <div className="nexus-skeleton h-48 lg:col-span-7" />
        <div className="nexus-skeleton h-48 lg:col-span-5" />
        <div className="nexus-skeleton h-48 lg:col-span-5" />
        <div className="nexus-skeleton h-48 lg:col-span-7" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="nexus-skeleton h-16" />
        <div className="nexus-skeleton h-16" />
        <div className="nexus-skeleton h-16" />
        <div className="nexus-skeleton h-16" />
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="nexus-skeleton h-72 xl:col-span-5" />
        <div className="nexus-skeleton h-72 xl:col-span-7" />
      </div>
    </div>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const {
    overview,
    games,
    pins,
    links,
    loading,
    refreshing,
    error,
    viewMode,
    setViewMode,
    refreshAll,
  } = useNexus();

  const hardPityBySlug = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of games) {
      if (item.hard_pity && item.hard_pity > 0) {
        map.set(item.link.slug, item.hard_pity);
      }
    }
    return map;
  }, [games]);

  const todayLabel = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  const firstName = useMemo(() => {
    const display = user?.name?.trim();
    if (display) return display.split(/\s+/)[0];
    if (user?.email) return user.email.split('@')[0];
    return 'Pilot';
  }, [user]);

  const coreApps = useMemo(() => {
    const apps = overview?.apps ?? [];
    return apps.filter((app) => app.id !== 'nexus' && app.id !== 'satellite');
  }, [overview]);

  const satellites = overview?.satellites?.length ? overview.satellites : links;
  const stats = overview?.stats;

  const handleViewChange = (next: ViewMode) => {
    setViewMode(next, false);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 space-y-6 nexus-animate-in">
      {/* Purposeful Observatory Hero Header */}
      <header className="flex flex-col gap-5 pb-5 nexus-hairline-b lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2 min-w-0">
          <p className="text-xs font-medium text-[var(--muted)]">{todayLabel}</p>
          <h1 className="text-2xl sm:text-[2rem] font-semibold tracking-tight text-[var(--text)] leading-tight">
            {getGreeting()}, {firstName}
          </h1>

          {/* Restrained inline ecosystem pulse summary */}
          {stats ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Gamepad2 size={13} className="text-[var(--accent)]" aria-hidden="true" />
                <span className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text)]">
                  {stats.total_tracked_games}
                </span>
                tracked games
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Activity size={13} className="text-[var(--app-chronicle)]" aria-hidden="true" />
                <span className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text)]">
                  {formatHoursCompact(stats.total_playtime_seconds)}
                </span>
                logged
              </span>
              <span className="inline-flex items-center gap-1.5">
                {stats.tracker_restricted ? (
                  <>
                    <Lock size={12} className="text-[var(--warning)]" aria-hidden="true" />
                    <span className="text-[var(--warning)]">Pulls owner only</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={13} className="text-[var(--app-tracker)]" aria-hidden="true" />
                    <span
                      className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text)]"
                      data-privacy="blur"
                    >
                      {formatNumber(stats.total_pulls)}
                    </span>
                    pulls recorded
                  </>
                )}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text)]">
                  {stats.upcoming_events_count}
                </span>
                upcoming events
              </span>
            </div>
          ) : (
            <p className="text-sm text-[var(--muted)]">
              Your connected Aether apps, schedules, and game telemetry in one view.
            </p>
          )}
        </div>

        {/* View Toggle & Refresh */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Home view mode"
            className="inline-flex items-center rounded-[var(--nx-radius-md)] border border-[var(--border-strong)] bg-[var(--surface-well)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'deck'}
              onClick={() => handleViewChange('deck')}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-[var(--nx-radius-sm)] text-xs font-medium transition-colors ${
                viewMode === 'deck'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]'
                  : 'text-[var(--muted)] border border-transparent hover:text-[var(--text)]'
              }`}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              <span>Command Deck</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'constellation'}
              onClick={() => handleViewChange('constellation')}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-[var(--nx-radius-sm)] text-xs font-medium transition-colors ${
                viewMode === 'constellation'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]'
                  : 'text-[var(--muted)] border border-transparent hover:text-[var(--text)]'
              }`}
            >
              <Compass size={14} aria-hidden="true" />
              <span>Constellation</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => refreshAll({ silent: true })}
            disabled={refreshing}
            aria-label="Refresh overview"
            title="Refresh overview"
            className="nexus-btn-secondary nexus-touch-target min-h-[42px] px-3 text-xs"
          >
            <RefreshCw
              size={14}
              className={refreshing ? 'animate-spin' : ''}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </header>

      {/* Error Banner */}
      {error && !overview && (
        <div
          role="alert"
          className="nexus-surface border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-[var(--text)]">{error}</p>
          <button type="button" onClick={() => refreshAll()} className="nexus-btn-secondary text-xs">
            Retry
          </button>
        </div>
      )}

      {/* Main Stage */}
      {loading && !overview ? (
        <DeckSkeleton />
      ) : viewMode === 'constellation' ? (
        <section aria-label="Constellation hub map" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--muted)]">
            <p>
              Select any app, game, or satellite node to inspect cross-database links and live telemetry.
            </p>
            <Link to="/games" className="font-medium text-[var(--accent)] hover:underline">
              Browse game dossiers
            </Link>
          </div>
          <ConstellationMap className="w-full" />
        </section>
      ) : (
        <div className="space-y-7">
          {/* Connected Apps Grid (asymmetric 7/5 observatory rhythm on desktop) */}
          <section aria-label="Connected apps">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-sm font-semibold text-[var(--text)]">Connected apps</h2>
              <Link
                to="/status"
                className="text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)] transition-colors"
              >
                Check service health
              </Link>
            </div>

            {coreApps.length === 0 ? (
              <EmptyState
                icon={Globe}
                title="No apps configured yet"
                description="Core Aether app cards appear here once the Worker overview responds."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
                {coreApps.map((app, index) => {
                  const isWide = index === 0 || index === 3;
                  return (
                    <AppNodeCard
                      key={app.id}
                      app={app}
                      featured={isWide}
                      className={isWide ? 'lg:col-span-7' : 'lg:col-span-5'}
                    />
                  );
                })}
              </div>
            )}
          </section>

          {/* Pinned Strip */}
          <PinnedStrip pins={pins} />

          {/* Two-Column Lower Stage */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left: Today & Upcoming */}
            <TodayTimeline
              events={overview?.upcoming ?? []}
              maxItems={6}
              className="xl:col-span-5"
            />

            {/* Right: Continue & Game Spotlight */}
            <section className="nexus-surface p-5 xl:col-span-7" aria-label="Game spotlight">
              <div className="flex items-center justify-between gap-3 pb-3.5 nexus-hairline-b">
                <div>
                  <h2 className="text-base font-semibold text-[var(--text)]">Game spotlight</h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Playtime, pity progress, and guides stitched across your apps
                  </p>
                </div>
                <Link
                  to="/games"
                  className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                >
                  All games
                </Link>
              </div>

              {(overview?.games ?? []).length === 0 ? (
                <div className="py-6">
                  <EmptyState
                    icon={Gamepad2}
                    title="No linked games"
                    description="Link game aliases in Settings to combine pulls, playtime, guides, and Codex entries."
                    action={
                      <Link to="/settings?tab=aliases" className="nexus-btn-secondary text-xs">
                        Add game alias
                      </Link>
                    }
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {overview!.games.map((game) => {
                    const accent = resolveAccentColor(game.accent);
                    const resolvedHardPity = Math.max(
                      hardPityBySlug.get(game.slug) ?? 80,
                      game.soft_pity ?? 0,
                      game.current_pity ?? 0,
                    );
                    const pityRatio =
                      !game.tracker_restricted && game.current_pity != null && resolvedHardPity > 0
                        ? Math.min(1, Math.max(0, game.current_pity / resolvedHardPity))
                        : null;
                    const softPity =
                      game.soft_pity != null && game.soft_pity > 0 && game.soft_pity < resolvedHardPity
                        ? game.soft_pity
                        : null;
                    const softPct = softPity != null ? Math.round((softPity / resolvedHardPity) * 100) : null;
                    const nearPity =
                      pityRatio !== null &&
                      (softPity != null && game.current_pity != null
                        ? game.current_pity >= softPity
                        : pityRatio >= 0.8);
                    const mapHref = safeHref(game.map_url);

                    return (
                      <li key={game.slug} className="py-4 first:pt-4 last:pb-1">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: accent }}
                                aria-hidden="true"
                              />
                              <Link
                                to={`/games/${game.slug}`}
                                className="text-sm sm:text-base font-semibold text-[var(--text)] hover:text-[var(--accent)] transition-colors truncate"
                              >
                                {game.display_name}
                              </Link>
                              {game.guaranteed && !game.tracker_restricted && (
                                <StatusBadge tone="warning" label="Guaranteed" />
                              )}
                              {game.tracker_restricted && (
                                <StatusBadge restricted label="Pulls locked" />
                              )}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                              <span className="whitespace-nowrap">
                                <span className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text-secondary)]">
                                  {formatHoursCompact(game.playtime_seconds)}
                                </span>{' '}
                                played
                              </span>
                              <span className="whitespace-nowrap">
                                <span className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text-secondary)]">
                                  {game.session_count}
                                </span>{' '}
                                sessions
                              </span>
                              {!game.tracker_restricted && (
                                <span className="whitespace-nowrap">
                                  <span
                                    className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text-secondary)]"
                                    data-privacy="blur"
                                  >
                                    {formatNumber(game.total_pulls)}
                                  </span>{' '}
                                  pulls
                                </span>
                              )}
                              <span className="whitespace-nowrap">
                                <span className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text-secondary)]">
                                  {game.guide_count}
                                </span>{' '}
                                {game.guide_count === 1 ? 'guide' : 'guides'}
                              </span>
                              {game.last_played_at && (
                                <span className="whitespace-nowrap">
                                  {formatRelativeTime(game.last_played_at)}
                                </span>
                              )}
                            </div>

                            {/* Pity Gauge Bar */}
                            {pityRatio !== null && game.current_pity != null && (
                              <div className="mt-3 max-w-md">
                                <div className="flex items-center justify-between text-[11px] mb-1">
                                  <span className="text-[var(--muted)]">
                                    Current pity
                                    {softPity != null && (
                                      <span className="ml-1.5 text-[var(--muted)]">
                                        (soft {softPity})
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    className="font-[var(--font-mono)] nexus-tabular font-medium"
                                    style={{ color: nearPity ? 'var(--gold)' : 'var(--text-secondary)' }}
                                    data-privacy="blur"
                                  >
                                    {game.current_pity} / {resolvedHardPity}
                                  </span>
                                </div>
                                <div className="relative h-1.5 w-full rounded-full bg-[var(--surface-well)] overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all duration-300"
                                    style={{
                                      width: `${Math.round(pityRatio * 100)}%`,
                                      backgroundColor: nearPity ? 'var(--gold)' : accent,
                                    }}
                                  />
                                  {softPct != null && (
                                    <span
                                      title={`Soft pity at ${softPity}`}
                                      className="absolute inset-y-0 w-[1.5px] bg-[var(--text-secondary)]/70"
                                      style={{ left: `${softPct}%` }}
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                              </div>
                            )}

                            {game.upcoming_event_title && (
                              <p className="mt-2 text-xs text-[var(--text-secondary)] truncate">
                                Next: {game.upcoming_event_title}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {mapHref && (
                              <a
                                href={mapHref}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="nexus-btn-ghost min-h-[34px] px-2.5 text-xs"
                              >
                                Map
                                <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            )}
                            <Link
                              to={`/games/${game.slug}`}
                              className="nexus-btn-secondary min-h-[34px] px-3 text-xs"
                            >
                              Open dossier
                            </Link>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Satellites Row */}
          <section aria-label="Satellite websites">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <Globe size={15} className="text-[var(--app-satellite)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--text)]">Satellites</h2>
                <span className="font-[var(--font-mono)] nexus-tabular text-xs text-[var(--muted)]">
                  {satellites.length}
                </span>
              </div>
              <Link
                to="/settings?tab=links"
                className="text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)] transition-colors"
              >
                Manage links
              </Link>
            </div>

            {satellites.length === 0 ? (
              <EmptyState
                icon={Globe}
                title="No satellite sites yet"
                description="Add companion maps, bingo boards, or telemetry tools from Settings."
                action={
                  <Link to="/settings?tab=links" className="nexus-btn-secondary text-xs">
                    Add satellite link
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {satellites.map((link) => {
                  const href = safeHref(link.url);
                  const accent = resolveAccentColor(link.accent, 'var(--app-satellite)');
                  const host = getHostname(link.url);

                  const cardContent = (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: accent }}
                            aria-hidden="true"
                          />
                          <h3 className="text-sm font-semibold text-[var(--text)] truncate">
                            {link.name}
                          </h3>
                        </div>
                        <span className="nexus-pill shrink-0">{link.category || 'Utility'}</span>
                      </div>

                      {link.description && (
                        <p className="mt-2.5 text-xs text-[var(--muted)] leading-relaxed line-clamp-2">
                          {link.description}
                        </p>
                      )}

                      <div className="mt-3 pt-2.5 nexus-hairline-t flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                        <span className="font-[var(--font-mono)] truncate">{host}</span>
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] shrink-0">
                          Open
                          <ExternalLink size={11} aria-hidden="true" />
                        </span>
                      </div>
                    </>
                  );

                  return href ? (
                    <a
                      key={link.id}
                      href={href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="nexus-surface-interactive flex flex-col justify-between p-4 min-w-0"
                    >
                      {cardContent}
                    </a>
                  ) : (
                    <div
                      key={link.id}
                      className="nexus-surface flex flex-col justify-between p-4 min-w-0"
                    >
                      {cardContent}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default HomePage;
