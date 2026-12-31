import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, ExternalLink, RefreshCw } from 'lucide-react';
import type { CalendarEvent, CalendarResponse } from '@shared/types';
import { api } from '@/lib/api';
import {
  formatDayHeading,
  formatTime,
  getAppAccentVar,
  safeHref,
  startOfDay,
  toEpochMs,
} from '@/lib/format';
import { EmptyState } from '@/components/deck/EmptyState';
import { StatusBadge } from '@/components/deck/StatusBadge';

type CalendarFilter = 'all' | 'archive' | 'codex' | 'upcoming';

const FILTER_OPTIONS: Array<{ id: CalendarFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'archive', label: 'Archive' },
  { id: 'codex', label: 'Codex' },
  { id: 'upcoming', label: 'Upcoming' },
];

function resolveAccentColor(accent: string | null | undefined, fallback: string): string {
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
    default:
      if (key.startsWith('--')) return `var(${key})`;
      if (key.startsWith('var(') || key.startsWith('#') || key.startsWith('rgb') || key.startsWith('hsl')) {
        return accent;
      }
      return fallback;
  }
}

function getDateKey(ts: number): string {
  const ms = toEpochMs(ts);
  if (ms == null) return 'unknown';
  const d = startOfDay(new Date(ms));
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function CalendarPage() {
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<CalendarFilter>('all');

  const loadCalendar = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const response = await api.getCalendar();
      setData(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load calendar timeline.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCalendar(false);
  }, [loadCalendar]);

  const counts = useMemo(() => {
    const events = data?.events ?? [];
    const todayStart = startOfDay(new Date()).getTime();
    return {
      all: events.length,
      archive: events.filter((e) => e.source === 'archive').length,
      codex: events.filter((e) => e.source === 'codex').length,
      upcoming: events.filter((e) => {
        const ms = toEpochMs(e.start_at);
        return ms != null && ms >= todayStart && !e.is_completed;
      }).length,
    };
  }, [data]);

  const groupedEvents = useMemo(() => {
    const events = data?.events ?? [];
    const todayStart = startOfDay(new Date()).getTime();

    const filtered = events.filter((event) => {
      if (filter === 'archive') return event.source === 'archive';
      if (filter === 'codex') return event.source === 'codex';
      if (filter === 'upcoming') {
        const ms = toEpochMs(event.start_at);
        return ms != null && ms >= todayStart && !event.is_completed;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => (toEpochMs(a.start_at) ?? 0) - (toEpochMs(b.start_at) ?? 0));
    const map = new Map<string, { heading: string; dateMs: number; events: CalendarEvent[] }>();

    for (const event of sorted) {
      const key = getDateKey(event.start_at);
      const ms = toEpochMs(event.start_at) ?? 0;
      const existing = map.get(key);
      if (existing) {
        existing.events.push(event);
      } else {
        map.set(key, {
          heading: formatDayHeading(ms),
          dateMs: ms,
          events: [event],
        });
      }
    }

    return Array.from(map.entries()).map(([key, value]) => ({ key, ...value }));
  }, [data, filter]);

  return (
    <div className="mx-auto w-full max-w-[1160px] px-4 py-5 sm:px-6 lg:px-8 space-y-6 nexus-animate-in">
      {/* Header */}
      <header className="flex flex-col gap-4 pb-5 nexus-hairline-b sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[2rem] font-semibold tracking-tight text-[var(--text)] leading-tight">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Merged read-only timeline from Aether Archive reminders and Aether Codex airing dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <>
              <StatusBadge
                source={data.sources.archive}
                label={`Archive: ${data.sources.archive === 'd1' ? 'Live' : data.sources.archive === 'sample' ? 'Sample' : 'Unlinked'}`}
              />
              <StatusBadge
                source={data.sources.codex}
                label={`Codex: ${data.sources.codex === 'd1' ? 'Live' : data.sources.codex === 'sample' ? 'Sample' : 'Unlinked'}`}
              />
            </>
          )}
          <button
            type="button"
            onClick={() => loadCalendar(true)}
            disabled={refreshing}
            className="nexus-btn-secondary min-h-[34px] px-3 text-xs"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </header>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter calendar source">
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(option.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] rounded-[var(--nx-radius-pill)] border px-3.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                }`}
              >
                <span>{option.label}</span>
                <span className="font-[var(--font-mono)] nexus-tabular text-[11px] text-[var(--muted)]">
                  {counts[option.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error */}
      {error && !data && (
        <div
          role="alert"
          className="nexus-surface border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-[var(--text)]">{error}</p>
          <button type="button" onClick={() => loadCalendar(false)} className="nexus-btn-secondary text-xs">
            Retry
          </button>
        </div>
      )}

      {/* Timeline Content */}
      {loading && !data ? (
        <div className="space-y-4" aria-busy="true">
          <div className="nexus-skeleton h-28" />
          <div className="nexus-skeleton h-36" />
          <div className="nexus-skeleton h-28" />
        </div>
      ) : groupedEvents.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events match this filter"
          description="Try switching back to All to inspect past resets or completed reminders."
          action={
            filter !== 'all' ? (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="nexus-btn-secondary text-xs"
              >
                Show all events
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          {groupedEvents.map((group) => (
            <section key={group.key} aria-label={group.heading} className="space-y-2.5">
              <div className="flex items-center justify-between gap-3 px-1">
                <h2 className="text-sm font-semibold text-[var(--text)]">{group.heading}</h2>
                <span className="font-[var(--font-mono)] nexus-tabular text-xs text-[var(--muted)]">
                  {group.events.length} {group.events.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              <ul className="nexus-surface divide-y divide-[var(--border-subtle)] overflow-hidden">
                {group.events.map((event) => {
                  const href = safeHref(event.href);
                  const dotColor = resolveAccentColor(event.accent, getAppAccentVar(event.source));

                  return (
                    <li
                      key={event.id}
                      className="px-4 py-3.5 sm:px-5 flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-4"
                    >
                      {/* Time column */}
                      <div className="sm:w-20 shrink-0 flex items-center gap-2 sm:block sm:pt-0.5">
                        <span className="font-[var(--font-mono)] nexus-tabular text-xs font-medium text-[var(--text-secondary)]">
                          {event.has_time ? formatTime(event.start_at) : 'All day'}
                        </span>
                        {event.is_completed && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--success)] sm:mt-1 sm:flex">
                            <CheckCircle2 size={12} aria-hidden="true" />
                            Done
                          </span>
                        )}
                      </div>

                      {/* Identity dot */}
                      <span
                        className="hidden sm:block mt-1.5 h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />

                      {/* Details */}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium leading-snug ${
                                event.is_completed
                                  ? 'text-[var(--muted)] line-through'
                                  : 'text-[var(--text)]'
                              }`}
                            >
                              {event.title}
                            </p>
                            {event.subtitle && (
                              <p className="mt-0.5 text-xs text-[var(--muted)]">{event.subtitle}</p>
                            )}
                          </div>

                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 rounded-[var(--nx-radius-sm)] border border-[var(--border)] bg-[var(--surface-well)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)] shrink-0 transition-colors"
                            >
                              Open
                              <ExternalLink size={11} aria-hidden="true" />
                            </a>
                          )}
                        </div>

                        {event.notes && (
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                            {event.notes}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span
                            className="inline-flex items-center rounded-[var(--nx-radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-well)] px-2 py-0.5 text-[11px] font-medium"
                            style={{ color: getAppAccentVar(event.source) }}
                          >
                            {event.source === 'archive' ? 'Archive' : 'Codex'}
                          </span>
                          {event.game_slug ? (
                            <Link
                              to={`/games/${event.game_slug}`}
                              className="nexus-pill hover:border-[var(--border-strong)] hover:text-[var(--text)] transition-colors"
                            >
                              {event.group_label}
                            </Link>
                          ) : event.group_label ? (
                            <span className="nexus-pill">{event.group_label}</span>
                          ) : null}
                          {event.phase_label && <span className="nexus-pill">{event.phase_label}</span>}
                          {event.server_label && <span className="nexus-pill">{event.server_label}</span>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export default CalendarPage;
