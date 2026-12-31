import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Database,
  ExternalLink,
  Laptop,
  Lock,
  RefreshCw,
  Server,
} from 'lucide-react';
import type { EcosystemStatusItem, EcosystemStatusPayload, LocalProbeTarget } from '@shared/types';
import {
  api,
  LOCAL_COMPANION_DEFAULTS,
  probeLocalCompanion,
  type LocalProbeResult,
} from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import {
  formatDateTime,
  formatNumber,
  formatRelativeTime,
  getAppAccentVar,
  safeHref,
} from '@/lib/format';
import { EmptyState } from '@/components/deck/EmptyState';
import { StatTile } from '@/components/deck/StatTile';
import { StatusBadge } from '@/components/deck/StatusBadge';

export function StatusPage() {
  const { showLocalProbes, setShowLocalProbes } = useTheme();
  const [status, setStatus] = useState<EcosystemStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [probingLocal, setProbingLocal] = useState(false);
  const [localResults, setLocalResults] = useState<Record<string, LocalProbeResult>>({});

  const loadStatus = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const payload = await api.getEcosystemStatus();
      setStatus(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch ecosystem health status.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const probeTargets: LocalProbeTarget[] =
    status?.local_probes && status.local_probes.length > 0
      ? status.local_probes
      : LOCAL_COMPANION_DEFAULTS.map((item) => ({
          id: item.id,
          app_id: item.id.includes('chronicle') ? 'chronicle' : 'tracker',
          label: item.label,
          url: item.url,
          port: item.port,
        }));

  const runLocalProbes = useCallback(
    async (targets: LocalProbeTarget[]) => {
      if (targets.length === 0) return;
      setProbingLocal(true);
      try {
        const entries = await Promise.all(
          targets.map(async (target) => {
            const result = await probeLocalCompanion(target.url, 1500);
            return [target.id, result] as const;
          }),
        );
        const next: Record<string, LocalProbeResult> = {};
        for (const [id, result] of entries) {
          next[id] = result;
        }
        setLocalResults(next);
      } finally {
        setProbingLocal(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadStatus(false);
  }, [loadStatus]);

  useEffect(() => {
    if (showLocalProbes && status) {
      runLocalProbes(probeTargets);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLocalProbes, Boolean(status)]);

  const handleToggleLocalProbes = () => {
    const next = !showLocalProbes;
    setShowLocalProbes(next, true);
    if (next) {
      runLocalProbes(probeTargets);
    } else {
      setLocalResults({});
    }
  };

  const services = status?.services ?? [];
  const reachableCount = services.filter((s) => s.reachable).length;
  const liveDbCount = services.filter((s) => s.source === 'd1').length;

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8 space-y-6 nexus-animate-in">
      {/* Header */}
      <header className="flex flex-col gap-4 pb-5 nexus-hairline-b sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[2rem] font-semibold tracking-tight text-[var(--text)] leading-tight">
            Status
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Worker reachability, D1 binding state, and optional local companion checks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {status?.checked_at && (
            <span className="text-xs text-[var(--muted)]">
              Checked {formatRelativeTime(status.checked_at)}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              loadStatus(true);
              if (showLocalProbes) runLocalProbes(probeTargets);
            }}
            disabled={refreshing || probingLocal}
            className="nexus-btn-primary text-xs"
          >
            <RefreshCw
              size={14}
              className={refreshing || probingLocal ? 'animate-spin' : ''}
              aria-hidden="true"
            />
            {refreshing ? 'Checking...' : 'Refresh checks'}
          </button>
        </div>
      </header>

      {/* Error */}
      {error && !status && (
        <div
          role="alert"
          className="nexus-surface border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-[var(--text)]">{error}</p>
          <button type="button" onClick={() => loadStatus(false)} className="nexus-btn-secondary text-xs">
            Retry
          </button>
        </div>
      )}

      {/* Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatTile
          label="Reachable services"
          value={status ? `${reachableCount} / ${services.length}` : '—'}
          icon={Server}
          accentColor="var(--success)"
        />
        <StatTile
          label="Live D1 bindings"
          value={status ? `${liveDbCount} / ${services.length}` : '—'}
          icon={Database}
          accentColor="var(--accent)"
        />
        <StatTile
          label="Environment"
          value={status?.environment || '—'}
          icon={Activity}
          accentColor="var(--app-codex)"
        />
        <StatTile
          label="Tracker access"
          value={
            status ? (status.tracker_restricted ? 'Owner only' : 'Unlocked') : '—'
          }
          icon={Lock}
          accentColor={status?.tracker_restricted ? 'var(--warning)' : 'var(--app-tracker)'}
        />
      </div>

      {/* Worker & D1 Health Grid */}
      <section className="space-y-3" aria-label="Core service health">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[var(--text)]">Workers & D1 bindings</h2>
          {status?.checked_at && (
            <span className="hidden sm:inline font-[var(--font-mono)] nexus-tabular text-[11px] text-[var(--muted)]">
              {formatDateTime(status.checked_at)}
            </span>
          )}
        </div>

        {loading && !status ? (
          <div className="space-y-2.5" aria-busy="true">
            <div className="nexus-skeleton h-14" />
            <div className="nexus-skeleton h-14" />
            <div className="nexus-skeleton h-14" />
            <div className="nexus-skeleton h-14" />
          </div>
        ) : services.length === 0 ? (
          <EmptyState
            icon={Server}
            title="No health records returned"
            description="Run Refresh checks to query Worker and D1 bindings."
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block nexus-surface overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="nexus-hairline-b text-[11px] font-medium text-[var(--muted)] bg-[var(--surface-well)]/60">
                    <th className="py-3 pl-5 pr-3">Service</th>
                    <th className="py-3 px-3">Reachable</th>
                    <th className="py-3 px-3">Latency</th>
                    <th className="py-3 px-3">D1 state</th>
                    <th className="py-3 px-3">Records</th>
                    <th className="py-3 px-3">Last sync</th>
                    <th className="py-3 pl-3 pr-5 text-right">Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {services.map((service: EcosystemStatusItem) => {
                    const href = safeHref(service.url);
                    const accent = getAppAccentVar(service.id);

                    return (
                      <tr key={service.id} className="hover:bg-[var(--surface-hover)]/45 transition-colors">
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: accent }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--text)]">{service.name}</p>
                              <p className="mt-0.5 font-[var(--font-mono)] text-[11px] text-[var(--muted)]">
                                {service.binding_name}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          {service.reachable ? (
                            <StatusBadge tone="success" label="Reachable" />
                          ) : service.configured ? (
                            <StatusBadge tone="danger" label="Offline" />
                          ) : (
                            <StatusBadge tone="neutral" label="Unconfigured" />
                          )}
                        </td>
                        <td className="py-3.5 px-3 font-[var(--font-mono)] nexus-tabular text-xs text-[var(--text-secondary)]">
                          {service.latency_ms != null ? `${service.latency_ms} ms` : '—'}
                        </td>
                        <td className="py-3.5 px-3">
                          <StatusBadge source={service.source} restricted={service.restricted} />
                        </td>
                        <td className="py-3.5 px-3 font-[var(--font-mono)] nexus-tabular text-xs text-[var(--text-secondary)]">
                          {service.restricted ? (
                            <span className="text-[var(--muted)]">Hidden</span>
                          ) : service.record_count != null ? (
                            formatNumber(service.record_count)
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-xs text-[var(--muted)] whitespace-nowrap">
                          {service.last_synced_at
                            ? formatRelativeTime(service.last_synced_at)
                            : service.message || '—'}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right">
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                            >
                              Open
                              <ExternalLink size={11} aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="text-xs text-[var(--muted)]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden space-y-3">
              {services.map((service: EcosystemStatusItem) => {
                const href = safeHref(service.url);
                const accent = getAppAccentVar(service.id);

                return (
                  <article key={service.id} className="nexus-surface p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: accent }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[var(--text)] truncate">
                            {service.name}
                          </h3>
                          <p className="font-[var(--font-mono)] text-[11px] text-[var(--muted)] truncate">
                            {service.binding_name}
                          </p>
                        </div>
                      </div>
                      <StatusBadge source={service.source} restricted={service.restricted} />
                    </div>

                    <dl className="grid grid-cols-2 gap-3 pt-2.5 nexus-hairline-t text-xs">
                      <div>
                        <dt className="text-[11px] text-[var(--muted)]">Reachable</dt>
                        <dd className="mt-1">
                          {service.reachable ? (
                            <StatusBadge tone="success" label="Reachable" />
                          ) : service.configured ? (
                            <StatusBadge tone="danger" label="Offline" />
                          ) : (
                            <StatusBadge tone="neutral" label="Unconfigured" />
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--muted)]">Latency</dt>
                        <dd className="mt-1 font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text)]">
                          {service.latency_ms != null ? `${service.latency_ms} ms` : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--muted)]">Records</dt>
                        <dd className="mt-1 font-[var(--font-mono)] nexus-tabular font-medium text-[var(--text-secondary)]">
                          {service.restricted
                            ? 'Hidden'
                            : service.record_count != null
                              ? formatNumber(service.record_count)
                              : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--muted)]">Last sync</dt>
                        <dd className="mt-1 text-[var(--text-secondary)]">
                          {service.last_synced_at
                            ? formatRelativeTime(service.last_synced_at)
                            : '—'}
                        </dd>
                      </div>
                    </dl>

                    {(service.message || href) && (
                      <div className="pt-2.5 nexus-hairline-t flex items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--muted)] truncate">{service.message}</span>
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex items-center gap-1 font-medium text-[var(--accent)] shrink-0"
                          >
                            Open
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Local PC Companions (Opt-in Probe) */}
      <section className="nexus-surface p-5 space-y-4" aria-label="Local PC companions">
        <div className="flex flex-col gap-3 pb-3.5 nexus-hairline-b sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] text-[var(--accent)] shrink-0">
              <Laptop size={17} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">Local PC companions</h2>
              <p className="mt-0.5 text-xs text-[var(--muted)] leading-relaxed">
                Optional check against desktop daemons running on this browser&apos;s machine. Disabled by default to avoid noisy offline probes.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={showLocalProbes}
              onClick={handleToggleLocalProbes}
              className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors ${
                showLocalProbes
                  ? 'border-[var(--accent)] bg-[var(--accent)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-well)]'
              }`}
            >
              <span className="sr-only">Enable local companion probes</span>
              <span
                className={`inline-block h-4 w-4 rounded-full transition-transform ${
                  showLocalProbes
                    ? 'translate-x-5 bg-[var(--accent-fg)]'
                    : 'translate-x-1 bg-[var(--muted)]'
                }`}
              />
            </button>
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {showLocalProbes ? 'Enabled' : 'Off'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {probeTargets.map((target) => {
            const result = localResults[target.id];
            const accent = getAppAccentVar(target.app_id);

            return (
              <div
                key={target.id}
                className="rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: accent }}
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-[var(--text)] truncate">
                      {target.label}
                    </p>
                  </div>
                  <p className="mt-1 font-[var(--font-mono)] nexus-tabular text-xs text-[var(--muted)]">
                    127.0.0.1:{target.port}
                  </p>
                </div>

                <div className="text-right shrink-0 space-y-1">
                  {result ? (
                    result.online ? (
                      <StatusBadge tone="success" label="Online on this PC" />
                    ) : (
                      <StatusBadge tone="neutral" label="Offline" />
                    )
                  ) : (
                    <StatusBadge tone="neutral" label={probingLocal ? 'Checking' : 'Not checked'} />
                  )}
                  {result?.online && result.latencyMs != null && (
                    <p className="font-[var(--font-mono)] nexus-tabular text-[11px] text-[var(--muted)]">
                      {result.latencyMs} ms
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-[var(--muted)]">
            Desktop probes use a 1.5s timeout and no-cors mode, so browser console errors stay quiet when daemons are closed.
          </p>
          <button
            type="button"
            onClick={() => runLocalProbes(probeTargets)}
            disabled={probingLocal}
            className="nexus-btn-secondary min-h-[34px] px-3 text-xs"
          >
            <RefreshCw size={13} className={probingLocal ? 'animate-spin' : ''} aria-hidden="true" />
            {probingLocal ? 'Probing...' : 'Probe now'}
          </button>
        </div>
      </section>
    </div>
  );
}

export default StatusPage;
