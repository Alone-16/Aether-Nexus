import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Clock,
  ExternalLink,
  Gamepad2,
  Library,
  Lock,
  MapPin,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import type { GameDossier, GameListItem } from '@shared/types';
import { api } from '@/lib/api';
import { useNexus } from '@/context/NexusContext';
import {
  formatDayHeading,
  formatHoursCompact,
  formatNumber,
  formatPlaytime,
  formatRelativeTime,
  formatShortDate,
  formatTime,
  getAppAccentVar,
  safeHref,
} from '@/lib/format';
import { EmptyState } from '@/components/deck/EmptyState';
import { StatusBadge } from '@/components/deck/StatusBadge';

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

function getRarityColor(rarity: number): string {
  if (rarity >= 5) return 'var(--gold)';
  if (rarity === 4) return 'var(--app-codex)';
  return 'var(--muted)';
}

function GamesIndexView() {
  const { games, loading, trackerRestricted } = useNexus();
  const [query, setQuery] = useState('');

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return games;
    return games.filter(
      (g) =>
        g.link.display_name.toLowerCase().includes(q) ||
        g.link.slug.toLowerCase().includes(q) ||
        (g.codex_status ?? '').toLowerCase().includes(q),
    );
  }, [games, query]);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 space-y-6 nexus-animate-in">
      <header className="flex flex-col gap-4 pb-5 nexus-hairline-b sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[2rem] font-semibold tracking-tight text-[var(--text)] leading-tight">
            Games
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Unified dossiers combining pulls, playtime, Archive guides, and Codex status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {trackerRestricted && <StatusBadge restricted label="Pull data owner only" />}
          <Link to="/settings?tab=aliases" className="nexus-btn-secondary text-xs">
            Edit game aliases
          </Link>
        </div>
      </header>

      {/* Search bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter linked games"
            aria-label="Filter linked games"
            className="nexus-input pl-9"
          />
        </div>
        <p className="text-xs text-[var(--muted)]">
          Showing{' '}
          <span className="font-[var(--font-mono)] nexus-tabular text-[var(--text-secondary)]">
            {filteredGames.length}
          </span>{' '}
          of{' '}
          <span className="font-[var(--font-mono)] nexus-tabular text-[var(--text-secondary)]">
            {games.length}
          </span>{' '}
          linked games
        </p>
      </div>

      {/* Games Grid */}
      {loading && games.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-busy="true">
          <div className="nexus-skeleton h-56" />
          <div className="nexus-skeleton h-56" />
          <div className="nexus-skeleton h-56" />
        </div>
      ) : filteredGames.length === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title={query ? 'No matching games' : 'No games linked yet'}
          description={
            query
              ? 'Try clearing your filter or checking Settings for alias slugs.'
              : 'Map a game slug in Settings to join its records across all four Aether apps.'
          }
          action={
            query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="nexus-btn-secondary text-xs"
              >
                Clear filter
              </button>
            ) : (
              <Link to="/settings?tab=aliases" className="nexus-btn-primary text-xs">
                Add game alias
              </Link>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredGames.map((item: GameListItem) => {
            const accent = resolveAccentColor(item.link.accent);
            const targetPity = item.hard_pity ?? 80;
            const pityRatio =
              !item.tracker_restricted && item.current_pity != null && targetPity > 0
                ? Math.min(1, Math.max(0, item.current_pity / targetPity))
                : null;
            const nearPity = pityRatio !== null && pityRatio >= 0.8;

            const linkedSources: Array<{ label: string; color: string; active: boolean }> = [
              { label: 'Tracker', color: 'var(--app-tracker)', active: Boolean(item.link.tracker_game_id) },
              { label: 'Chronicle', color: 'var(--app-chronicle)', active: Boolean(item.link.chronicle_game_name) },
              { label: 'Archive', color: 'var(--app-archive)', active: Boolean(item.link.archive_section_slug) },
              { label: 'Codex', color: 'var(--app-codex)', active: Boolean(item.link.codex_query) },
            ];

            return (
              <Link
                key={item.link.id}
                to={`/games/${item.link.slug}`}
                className="nexus-surface-interactive relative flex flex-col justify-between overflow-hidden p-5 min-w-0"
              >
                <div
                  className="absolute inset-x-0 top-0 h-[2px]"
                  style={{ backgroundColor: accent }}
                  aria-hidden="true"
                />

                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-semibold text-[var(--text)] truncate">
                        {item.link.display_name}
                      </h2>
                      <p className="mt-0.5 font-[var(--font-mono)] text-xs text-[var(--muted)] truncate">
                        {item.link.slug}
                      </p>
                    </div>
                    {item.guaranteed && !item.tracker_restricted ? (
                      <StatusBadge tone="warning" label="Guaranteed" />
                    ) : item.codex_status ? (
                      <span className="nexus-pill shrink-0">{item.codex_status}</span>
                    ) : null}
                  </div>

                  {/* Key metrics */}
                  <dl className="mt-5 grid grid-cols-3 gap-3 pt-4 nexus-hairline-t">
                    <div className="min-w-0">
                      <dt className="text-[11px] text-[var(--muted)]">Playtime</dt>
                      <dd className="mt-0.5 font-[var(--font-mono)] nexus-tabular text-sm font-semibold text-[var(--text)] truncate">
                        {formatHoursCompact(item.playtime_seconds)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] text-[var(--muted)]">Pulls</dt>
                      <dd
                        className="mt-0.5 font-[var(--font-mono)] nexus-tabular text-sm font-semibold text-[var(--text)] truncate"
                        data-privacy={!item.tracker_restricted ? 'blur' : undefined}
                      >
                        {item.tracker_restricted ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--warning)]">
                            <Lock size={12} aria-hidden="true" />
                            Locked
                          </span>
                        ) : (
                          formatNumber(item.total_pulls)
                        )}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] text-[var(--muted)]">Guides</dt>
                      <dd className="mt-0.5 font-[var(--font-mono)] nexus-tabular text-sm font-semibold text-[var(--text)] truncate">
                        {item.guide_count}
                      </dd>
                    </div>
                  </dl>

                  {/* Pity bar */}
                  {pityRatio !== null && item.current_pity != null && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-[var(--muted)]">Current pity</span>
                        <span
                          className="font-[var(--font-mono)] nexus-tabular font-medium"
                          style={{ color: nearPity ? 'var(--gold)' : 'var(--text-secondary)' }}
                          data-privacy="blur"
                        >
                          {item.current_pity} / {targetPity}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--surface-well)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.round(pityRatio * 100)}%`,
                            backgroundColor: nearPity ? 'var(--gold)' : accent,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Linked app indicator footer */}
                <div className="mt-5 pt-3 nexus-hairline-t flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {linkedSources.map((src) => (
                      <span
                        key={src.label}
                        className={`inline-flex items-center gap-1 ${
                          src.active ? 'text-[var(--text-secondary)]' : 'text-[var(--muted)] opacity-45'
                        }`}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: src.active ? src.color : 'var(--muted)' }}
                          aria-hidden="true"
                        />
                        {src.label}
                      </span>
                    ))}
                  </div>
                  <span className="font-medium text-[var(--accent)]">Open</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DossierDetailView({ slug }: { slug: string }) {
  const [dossier, setDossier] = useState<GameDossier | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    api
      .getGameDossier(slug)
      .then((data) => {
        if (!active) return;
        setDossier(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load game dossier.');
        setDossier(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 space-y-6" aria-busy="true">
        <div className="nexus-skeleton h-28" />
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="nexus-skeleton h-80 xl:col-span-7" />
          <div className="nexus-skeleton h-80 xl:col-span-5" />
          <div className="nexus-skeleton h-72 xl:col-span-7" />
          <div className="nexus-skeleton h-72 xl:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !dossier) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-4">
        <Link to="/games" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)] hover:text-[var(--text)]">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to games
        </Link>
        <EmptyState
          icon={Gamepad2}
          title="Dossier unavailable"
          description={error || `No game alias matched "${slug}".`}
          action={
            <Link to="/games" className="nexus-btn-secondary text-xs">
              Browse all games
            </Link>
          }
        />
      </div>
    );
  }

  const accent = resolveAccentColor(dossier.link.accent);
  const { tracker, chronicle, archive, codex, satellites } = dossier;

  const maxSessionSeconds = Math.max(
    1,
    ...chronicle.recent_sessions.map((s) => s.duration_seconds || 0),
  );

  const jumpChips: Array<{ label: string; href: string | null; color: string; isMap?: boolean }> = [
    { label: 'Tracker', href: safeHref(tracker.url), color: 'var(--app-tracker)' },
    { label: 'Chronicle', href: safeHref(chronicle.url), color: 'var(--app-chronicle)' },
    { label: 'Archive', href: safeHref(archive.url), color: 'var(--app-archive)' },
    { label: 'Codex', href: safeHref(codex.url), color: 'var(--app-codex)' },
    ...satellites.map((sat) => ({
      label: sat.label,
      href: safeHref(sat.url),
      color: sat.kind === 'map' ? accent : 'var(--app-satellite)',
      isMap: sat.kind === 'map',
    })),
  ].filter((chip) => Boolean(chip.href));

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 space-y-6 nexus-animate-in">
      {/* Header */}
      <header className="space-y-4 pb-5 nexus-hairline-b">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/games"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] transition-colors"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            All games
          </Link>
          <Link
            to="/settings?tab=aliases"
            className="text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)] transition-colors"
          >
            Edit alias mapping
          </Link>
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <span
              className="mt-1 h-10 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-[2rem] font-semibold tracking-tight text-[var(--text)] leading-tight">
                {dossier.link.display_name}
              </h1>
              <p className="mt-1 font-[var(--font-mono)] text-xs text-[var(--muted)]">
                {dossier.link.slug}
              </p>
            </div>
          </div>

          {jumpChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {jumpChips.map((chip) => (
                <a
                  key={`${chip.label}-${chip.href}`}
                  href={chip.href!}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 rounded-[var(--nx-radius-pill)] border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors"
                >
                  {chip.isMap ? (
                    <MapPin size={12} style={{ color: chip.color }} aria-hidden="true" />
                  ) : (
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: chip.color }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{chip.label}</span>
                  <ExternalLink size={11} className="text-[var(--muted)]" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Main 4-Source Asymmetric Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Gacha & Pity Card — Aether Tracker */}
        <section className="nexus-surface p-5 xl:col-span-7 space-y-5" aria-label="Gacha and pity telemetry">
          <div className="flex items-start justify-between gap-3 pb-3.5 nexus-hairline-b">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] text-[var(--app-tracker)]"
              >
                <Sparkles size={16} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">Gacha & pity</h2>
                <p className="text-xs text-[var(--muted)]">Aether Tracker</p>
              </div>
            </div>
            <StatusBadge source={tracker.source} restricted={tracker.restricted} />
          </div>

          {tracker.restricted ? (
            <div className="rounded-[var(--nx-radius-lg)] border border-[var(--warning)]/35 bg-[var(--warning-soft)] p-5 flex items-start gap-3">
              <Lock size={18} className="mt-0.5 text-[var(--warning)] shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-[var(--text)]">
                  Pull history is restricted to the Tracker owner
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {tracker.reason ||
                    'Sign in with the owner email configured on the Worker to view pull counts, banner pity, and draw records.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              <dl className="grid grid-cols-3 gap-3">
                <div className="nexus-surface-well px-3.5 py-3">
                  <dt className="text-[11px] text-[var(--muted)]">Total pulls</dt>
                  <dd
                    className="mt-1 font-[var(--font-mono)] nexus-tabular text-xl font-semibold text-[var(--text)]"
                    data-privacy="blur"
                  >
                    {formatNumber(tracker.total_pulls)}
                  </dd>
                </div>
                <div className="nexus-surface-well px-3.5 py-3">
                  <dt className="text-[11px] text-[var(--muted)]">Top rarity</dt>
                  <dd
                    className="mt-1 font-[var(--font-mono)] nexus-tabular text-xl font-semibold text-[var(--gold)]"
                    data-privacy="blur"
                  >
                    {formatNumber(tracker.top_rarity_count)}
                  </dd>
                </div>
                <div className="nexus-surface-well px-3.5 py-3">
                  <dt className="text-[11px] text-[var(--muted)]">Average pity</dt>
                  <dd
                    className="mt-1 font-[var(--font-mono)] nexus-tabular text-xl font-semibold text-[var(--text)]"
                    data-privacy="blur"
                  >
                    {tracker.avg_pity != null ? tracker.avg_pity.toFixed(1) : '—'}
                  </dd>
                </div>
              </dl>

              {/* Pity Groups */}
              {tracker.pity_groups.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-medium text-[var(--muted)]">Active banner pity</h3>
                  <div className="space-y-3">
                    {tracker.pity_groups.map((group) => {
                      const hard = group.hard_pity ?? 80;
                      const soft = group.soft_pity ?? null;
                      const ratio = Math.min(1, Math.max(0, group.current_pity / Math.max(1, hard)));
                      const softPct = soft ? Math.min(100, Math.round((soft / hard) * 100)) : null;
                      const hot = soft ? group.current_pity >= soft : ratio >= 0.8;

                      return (
                        <div
                          key={group.id}
                          className="rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-sm font-medium text-[var(--text)] truncate">
                                {group.label}
                              </span>
                              {group.guaranteed && (
                                <StatusBadge tone="warning" label="Guaranteed" />
                              )}
                            </div>
                            <span
                              className="font-[var(--font-mono)] nexus-tabular text-sm font-semibold"
                              style={{ color: hot ? 'var(--gold)' : 'var(--text)' }}
                              data-privacy="blur"
                            >
                              {group.current_pity} / {hard}
                            </span>
                          </div>

                          <div className="relative mt-2.5 h-2 w-full rounded-full bg-[var(--surface)] overflow-hidden border border-[var(--border-subtle)]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.round(ratio * 100)}%`,
                                backgroundColor: hot ? 'var(--gold)' : 'var(--app-tracker)',
                              }}
                            />
                            {softPct !== null && (
                              <span
                                title={`Soft pity at ${soft}`}
                                className="absolute inset-y-0 w-[1.5px] bg-[var(--text-secondary)]/70"
                                style={{ left: `${softPct}%` }}
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                            <span data-privacy="blur">
                              <span className="font-[var(--font-mono)] nexus-tabular text-[var(--text-secondary)]">
                                {formatNumber(group.total_pulls)}
                              </span>{' '}
                              pulls total
                            </span>
                            <span data-privacy="blur">
                              {group.top_rarity_count} top rarity
                              {soft ? `, soft pity ${soft}` : ''}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Recent Notable Pulls */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-medium text-[var(--muted)]">Recent notable draws</h3>
                  {tracker.last_synced_at && (
                    <span className="text-[11px] text-[var(--muted)]">
                      Synced {formatRelativeTime(tracker.last_synced_at)}
                    </span>
                  )}
                </div>

                {tracker.recent_notable_pulls.length === 0 ? (
                  <p className="text-xs text-[var(--muted)] py-2">No notable pulls recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-[var(--border-subtle)] rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)]/50">
                    {tracker.recent_notable_pulls.slice(0, 6).map((pull) => (
                      <li
                        key={pull.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-flex items-center gap-0.5 font-[var(--font-mono)] nexus-tabular text-[11px] font-semibold"
                              style={{ color: getRarityColor(pull.rarity) }}
                            >
                              {pull.rarity}
                              <Star size={10} fill="currentColor" aria-hidden="true" />
                            </span>
                            <span
                              className="text-sm font-medium text-[var(--text)] truncate"
                              data-privacy="blur"
                            >
                              {pull.item_name}
                            </span>
                            {pull.outcome && (
                              <span className="nexus-pill">{pull.outcome}</span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--muted)] truncate">
                            {pull.banner_name || pull.item_type}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          {pull.pity != null && (
                            <p
                              className="font-[var(--font-mono)] nexus-tabular text-xs font-medium text-[var(--text-secondary)]"
                              data-privacy="blur"
                            >
                              Pity {pull.pity}
                            </p>
                          )}
                          <p className="text-[11px] text-[var(--muted)]">
                            {formatShortDate(pull.ts_ms)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>

        {/* Playtime Card — Aether Chronicle */}
        <section className="nexus-surface p-5 xl:col-span-5 space-y-5" aria-label="Playtime telemetry">
          <div className="flex items-start justify-between gap-3 pb-3.5 nexus-hairline-b">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] text-[var(--app-chronicle)]">
                <Clock size={16} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">Playtime</h2>
                <p className="text-xs text-[var(--muted)]">Aether Chronicle</p>
              </div>
            </div>
            <StatusBadge source={chronicle.source} />
          </div>

          <dl className="grid grid-cols-3 gap-3">
            <div className="nexus-surface-well px-3 py-3">
              <dt className="text-[11px] text-[var(--muted)]">Total</dt>
              <dd className="mt-1 font-[var(--font-mono)] nexus-tabular text-lg font-semibold text-[var(--text)]">
                {formatHoursCompact(chronicle.total_seconds)}
              </dd>
            </div>
            <div className="nexus-surface-well px-3 py-3">
              <dt className="text-[11px] text-[var(--muted)]">Sessions</dt>
              <dd className="mt-1 font-[var(--font-mono)] nexus-tabular text-lg font-semibold text-[var(--text)]">
                {chronicle.session_count}
              </dd>
            </div>
            <div className="nexus-surface-well px-3 py-3">
              <dt className="text-[11px] text-[var(--muted)]">Average</dt>
              <dd className="mt-1 font-[var(--font-mono)] nexus-tabular text-lg font-semibold text-[var(--text)]">
                {formatPlaytime(chronicle.avg_session_seconds)}
              </dd>
            </div>
          </dl>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-[var(--muted)]">Recent sessions</h3>
              {chronicle.last_played_at && (
                <span className="text-[11px] text-[var(--muted)]">
                  Last {formatRelativeTime(chronicle.last_played_at)}
                </span>
              )}
            </div>

            {chronicle.recent_sessions.length === 0 ? (
              <p className="text-xs text-[var(--muted)] py-2">
                No play sessions synced for this alias yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {chronicle.recent_sessions.slice(0, 6).map((session) => {
                  const pct = Math.max(
                    6,
                    Math.round((session.duration_seconds / maxSessionSeconds) * 100),
                  );
                  return (
                    <li key={session.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--text-secondary)] truncate">
                          {formatShortDate(session.started_at)}
                          <span className="ml-2 text-[var(--muted)]">{session.source_device}</span>
                        </span>
                        <span className="font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text)] shrink-0">
                          {formatPlaytime(session.duration_seconds)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--surface-well)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: 'var(--app-chronicle)',
                            opacity: 0.85,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Guides & Notes Card — Aether Archive */}
        <section className="nexus-surface p-5 xl:col-span-7 space-y-5" aria-label="Guides and events">
          <div className="flex items-start justify-between gap-3 pb-3.5 nexus-hairline-b">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] text-[var(--app-archive)]">
                <BookOpen size={16} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">Guides & notes</h2>
                <p className="text-xs text-[var(--muted)]">Aether Archive</p>
              </div>
            </div>
            <StatusBadge source={archive.source} />
          </div>

          {archive.page_summary && (
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {archive.page_summary}
            </p>
          )}

          {archive.guides.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">No guides linked for this game section yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)]/45">
              {archive.guides.map((guide) => {
                const href = safeHref(guide.href);
                return (
                  <li key={guide.id} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[var(--text)]">{guide.title}</span>
                        {guide.category && <span className="nexus-pill">{guide.category}</span>}
                      </div>
                      {guide.summary && (
                        <p className="mt-1 text-xs text-[var(--muted)] line-clamp-2">{guide.summary}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-[var(--font-mono)] nexus-tabular text-[11px] text-[var(--muted)]">
                        {guide.block_count} {guide.block_count === 1 ? 'block' : 'blocks'}
                      </span>
                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          Open
                          <ExternalLink size={11} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {archive.upcoming_events.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                  <CalendarDays size={13} aria-hidden="true" />
                  Upcoming events
                </h3>
                <Link to="/calendar" className="text-xs font-medium text-[var(--accent)] hover:underline">
                  Full calendar
                </Link>
              </div>
              <ul className="space-y-2">
                {archive.upcoming_events.map((event) => (
                  <li
                    key={event.id}
                    className="flex items-center justify-between gap-3 rounded-[var(--nx-radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-well)] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text)] truncate">{event.title}</p>
                      {event.phase_label && (
                        <p className="text-[11px] text-[var(--muted)]">{event.phase_label}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-medium text-[var(--text-secondary)]">
                        {formatDayHeading(event.start_at)}
                      </p>
                      {event.has_time && (
                        <p className="font-[var(--font-mono)] nexus-tabular text-[11px] text-[var(--muted)]">
                          {formatTime(event.start_at)}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Codex Entry Card — Aether Codex */}
        <section className="nexus-surface p-5 xl:col-span-5 space-y-5" aria-label="Codex entry">
          <div className="flex items-start justify-between gap-3 pb-3.5 nexus-hairline-b">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)]"
                style={{ color: getAppAccentVar('codex') }}
              >
                <Library size={16} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">Codex entry</h2>
                <p className="text-xs text-[var(--muted)]">Aether Codex</p>
              </div>
            </div>
            <StatusBadge source={codex.source} />
          </div>

          {codex.game_entry ? (
            <div className="rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    {codex.game_entry.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">{codex.game_entry.platform}</p>
                </div>
                <span className="nexus-pill">{codex.game_entry.status}</span>
              </div>

              <dl className="grid grid-cols-2 gap-3 pt-2.5 nexus-hairline-t">
                <div>
                  <dt className="text-[11px] text-[var(--muted)]">Rating</dt>
                  <dd className="mt-0.5 font-[var(--font-mono)] nexus-tabular text-sm font-semibold text-[var(--text)]">
                    {codex.game_entry.rating != null ? `${codex.game_entry.rating} / 10` : 'Unrated'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--muted)]">Logged hours</dt>
                  <dd className="mt-0.5 font-[var(--font-mono)] nexus-tabular text-sm font-semibold text-[var(--text)]">
                    {codex.game_entry.hours_played}h
                  </dd>
                </div>
              </dl>

              {codex.game_entry.notes && (
                <p className="pt-2.5 nexus-hairline-t text-xs text-[var(--text-secondary)] leading-relaxed">
                  {codex.game_entry.notes}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--muted)]">
              No matching backlog record found in Codex for this alias.
            </p>
          )}

          {codex.related_notes.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-[var(--muted)]">Related notes</h3>
              <ul className="space-y-2">
                {codex.related_notes.map((note) => {
                  const href = safeHref(note.href);
                  return (
                    <li
                      key={note.id}
                      className="rounded-[var(--nx-radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-well)]/60 px-3.5 py-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-[var(--text)]">{note.title}</p>
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="text-[var(--muted)] hover:text-[var(--accent)] shrink-0"
                            aria-label={`Open ${note.title}`}
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                      {note.snippet && (
                        <p className="mt-1 text-xs text-[var(--muted)] leading-relaxed">
                          {note.snippet}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function GameDossierPage() {
  const { slug } = useParams<{ slug?: string }>();
  if (slug) {
    return <DossierDetailView slug={slug} />;
  }
  return <GamesIndexView />;
}

export default GameDossierPage;
