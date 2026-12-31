import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, ExternalLink } from 'lucide-react';
import type { CalendarEvent } from '@shared/types';
import { formatDayHeading, formatTime, getAppAccentVar, resolveAccentColor, safeHref } from '@/lib/format';
import { EmptyState } from '@/components/deck/EmptyState';

export interface TodayTimelineProps {
  events: CalendarEvent[];
  maxItems?: number;
  className?: string;
}

export function TodayTimeline({ events, maxItems = 6, className = '' }: TodayTimelineProps) {
  const visible = events.slice(0, maxItems);

  return (
    <section className={`nexus-surface p-5 flex flex-col ${className}`}>
      <div className="flex items-center justify-between gap-3 pb-3.5 nexus-hairline-b">
        <div>
          <h2 className="text-base font-semibold text-[var(--text)]">Today & upcoming</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Archive reminders and Codex airing schedule
          </p>
        </div>
        <Link
          to="/calendar"
          className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
        >
          Open calendar
        </Link>
      </div>

      {visible.length === 0 ? (
        <div className="py-6">
          <EmptyState
            icon={CalendarDays}
            title="Nothing scheduled soon"
            description="Upcoming events from Archive and Codex will show up here automatically."
          />
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] flex-1">
          {visible.map((event) => {
            const href = safeHref(event.href);
            const dotColor = resolveAccentColor(event.accent, getAppAccentVar(event.source));
            const timeLabel = event.has_time ? formatTime(event.start_at) : 'All day';

            return (
              <li key={event.id} className="py-3 first:pt-3.5 last:pb-1">
                <div className="flex items-start gap-3">
                  {/* Date / Time column */}
                  <div className="w-[78px] shrink-0 text-right">
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {formatDayHeading(event.start_at)}
                    </p>
                    <p className="mt-0.5 font-[var(--font-mono)] nexus-tabular text-[11px] text-[var(--muted)]">
                      {timeLabel}
                    </p>
                  </div>

                  {/* Connector dot */}
                  <span
                    className="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 border-2 border-[var(--surface)]"
                    style={{ backgroundColor: dotColor }}
                    aria-hidden="true"
                  />

                  {/* Event details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-sm font-medium leading-snug ${
                          event.is_completed
                            ? 'text-[var(--muted)] line-through'
                            : 'text-[var(--text)]'
                        }`}
                      >
                        {event.title}
                      </p>
                      {event.is_completed && (
                        <CheckCircle2
                          size={14}
                          className="mt-0.5 shrink-0 text-[var(--success)]"
                          aria-label="Completed"
                        />
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center rounded-[var(--nx-radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-well)] px-2 py-0.5 text-[11px] font-medium"
                        style={{ color: getAppAccentVar(event.source) }}
                      >
                        {event.source === 'archive' ? 'Archive' : 'Codex'}
                      </span>
                      {event.group_label && (
                        <span className="text-[11px] text-[var(--muted)] truncate">
                          {event.group_label}
                        </span>
                      )}
                      {event.phase_label && (
                        <span className="text-[11px] text-[var(--muted)]">
                          {event.phase_label}
                        </span>
                      )}
                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--accent)]"
                        >
                          Open
                          <ExternalLink size={11} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
