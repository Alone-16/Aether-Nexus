import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Clock,
  ExternalLink,
  Library,
  Lock,
  Sparkles,
} from 'lucide-react';
import type { OverviewAppCard } from '@shared/types';
import { formatRelativeTime, getAppAccentVar, safeHref } from '@/lib/format';
import { StatusBadge } from '@/components/deck/StatusBadge';

export interface AppNodeCardProps {
  app: OverviewAppCard;
  featured?: boolean;
  className?: string;
}

function getIcon(id: OverviewAppCard['id']) {
  switch (id) {
    case 'codex':
      return Library;
    case 'archive':
      return BookOpen;
    case 'chronicle':
      return Clock;
    case 'tracker':
    default:
      return Sparkles;
  }
}

export function AppNodeCard({ app, featured = false, className = '' }: AppNodeCardProps) {
  const Icon = getIcon(app.id);
  const accent = app.accent_token?.startsWith('--')
    ? `var(${app.accent_token})`
    : getAppAccentVar(app.id);
  const extHref = safeHref(app.url);
  const internalTo = app.internal_path || '/games';

  return (
    <article
      className={`nexus-surface-interactive relative flex flex-col justify-between overflow-hidden ${
        featured ? 'p-5' : 'p-4 sm:p-5'
      } ${className}`}
    >
      {/* Hairline top identity bar */}
      <div
        className="absolute inset-x-0 top-0 h-[2px]"
        style={{ backgroundColor: accent, opacity: 0.85 }}
        aria-hidden="true"
      />

      {/* Header */}
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] shrink-0"
              style={{ color: accent }}
            >
              <Icon size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-[var(--text)] truncate leading-tight">
                {app.name}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--muted)] truncate">{app.tagline}</p>
            </div>
          </div>
          <StatusBadge source={app.source} restricted={app.restricted} />
        </div>

        {/* Headline Telemetry */}
        <div className="mt-5 flex items-baseline gap-2.5">
          {app.restricted ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--warning)]">
              <Lock size={14} aria-hidden="true" />
              Restricted to owner
            </span>
          ) : (
            <>
              <span
                className="font-[var(--font-mono)] nexus-tabular text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-[var(--text)] leading-none"
                data-privacy={app.id === 'tracker' ? 'blur' : undefined}
              >
                {app.headline_value}
              </span>
              <span className="text-xs text-[var(--muted)] truncate">{app.headline_label}</span>
            </>
          )}
        </div>

        {/* Micro-metrics */}
        {!app.restricted && app.metrics.length > 0 && (
          <dl className="mt-4 pt-3.5 nexus-hairline-t grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
            {app.metrics.slice(0, featured ? 3 : 2).map((metric) => (
              <div key={metric.label} className="min-w-0">
                <dt className="text-[11px] text-[var(--muted)] truncate">{metric.label}</dt>
                <dd
                  className="mt-0.5 font-[var(--font-mono)] nexus-tabular text-sm font-medium text-[var(--text-secondary)] truncate"
                  data-privacy={metric.sensitive ? 'blur' : undefined}
                >
                  {metric.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-4 pt-3 nexus-hairline-t flex items-center justify-between gap-2 text-xs">
        <span className="text-[var(--muted)] truncate">
          {app.last_updated_at
            ? `Updated ${formatRelativeTime(app.last_updated_at)}`
            : app.source === 'sample'
              ? 'Preview snapshot'
              : 'Ready'}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            to={internalTo}
            className="inline-flex items-center gap-1 rounded-[var(--nx-radius-sm)] px-2 py-1 font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors"
          >
            Inspect
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
          {extHref && (
            <a
              href={extHref}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 rounded-[var(--nx-radius-sm)] border border-[var(--border)] bg-[var(--surface-well)] px-2 py-1 font-medium text-[var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              Launch
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
