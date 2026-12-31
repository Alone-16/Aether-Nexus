import type { EcosystemStatusItem, EcosystemStatusPayload } from '@shared/types';
import type { Env, JwtClaims } from '../env';
import {
  getUserGameLinks,
  readArchiveSnapshot,
  readChronicleSnapshot,
  readCodexSnapshot,
  readTrackerSnapshot,
} from '../services/connectors';
import { buildLocalProbeTargets, getAppUrl } from '../services/ecosystem';
import { successResponse } from '../utils/response';

async function measure<T>(fn: () => Promise<T>): Promise<{ value: T; latency_ms: number }> {
  const start = performance.now();
  const value = await fn();
  return { value, latency_ms: Math.max(1, Math.round(performance.now() - start)) };
}

export async function handleStatusRoutes(
  request: Request,
  env: Env,
  requestId: string,
  pathname: string,
  claims: JwtClaims
): Promise<Response | null> {
  if (request.method !== 'GET' || pathname !== '/v1/ecosystem/status') return null;

  const userId = claims.sub;
  const nexusCheck = await measure(async () => {
    try {
      const row = await env.NEXUS_DB.prepare('SELECT COUNT(*) as cnt FROM game_links WHERE user_id = ?;')
        .bind(userId)
        .first<{ cnt: number }>();
      return { ok: true, count: Number(row?.cnt || 0), source: 'd1' as const };
    } catch {
      return { ok: false, count: null, source: 'unavailable' as const };
    }
  });

  const { links: gameLinks } = await getUserGameLinks(env, userId);

  const [codexRes, archiveRes, chronicleRes, trackerRes] = await Promise.all([
    measure(() => readCodexSnapshot(env, userId)),
    measure(() => readArchiveSnapshot(env, gameLinks)),
    measure(() => readChronicleSnapshot(env, userId)),
    measure(() => readTrackerSnapshot(env, claims)),
  ]);

  const codex = codexRes.value;
  const archive = archiveRes.value;
  const chronicle = chronicleRes.value;
  const tracker = trackerRes.value;

  const services: EcosystemStatusItem[] = [
    {
      id: 'nexus',
      name: 'Aether Nexus',
      url: new URL(request.url).origin,
      configured: true,
      reachable: nexusCheck.value.ok,
      latency_ms: nexusCheck.latency_ms,
      source: nexusCheck.value.source,
      binding_name: 'NEXUS_DB',
      last_synced_at: new Date().toISOString(),
      record_count: nexusCheck.value.count,
      message: nexusCheck.value.ok
        ? 'Nexus state database connected.'
        : 'Run local D1 migrations for NEXUS_DB.',
    },
    {
      id: 'codex',
      name: 'Aether Codex',
      url: getAppUrl(env, 'codex'),
      configured: Boolean(getAppUrl(env, 'codex')),
      reachable: codex.source !== 'unavailable',
      latency_ms: codexRes.latency_ms,
      source: codex.source,
      binding_name: 'AUTH_DB (read-only Codex)',
      last_synced_at: null,
      record_count:
        codex.media_count + codex.games_count + codex.books_count + codex.notes_count,
      message:
        codex.source === 'd1'
          ? 'Connected to shared Codex D1 tables.'
          : codex.source === 'sample'
            ? 'Serving local sample Codex records.'
            : 'Codex tables unavailable on AUTH_DB.',
    },
    {
      id: 'archive',
      name: 'Aether Archive',
      url: getAppUrl(env, 'archive'),
      configured: Boolean(getAppUrl(env, 'archive')),
      reachable: archive.source !== 'unavailable',
      latency_ms: archiveRes.latency_ms,
      source: archive.source,
      binding_name: 'ARCHIVE_DB',
      last_synced_at: null,
      record_count: archive.guide_count,
      message:
        archive.source === 'd1'
          ? 'Connected to Archive D1 guides & calendar.'
          : archive.source === 'sample'
            ? 'Serving local sample guides & calendar.'
            : 'ARCHIVE_DB binding not migrated or unavailable.',
    },
    {
      id: 'chronicle',
      name: 'Aether Chronicle',
      url: getAppUrl(env, 'chronicle'),
      configured: Boolean(getAppUrl(env, 'chronicle')),
      reachable: chronicle.source !== 'unavailable',
      latency_ms: chronicleRes.latency_ms,
      source: chronicle.source,
      binding_name: 'CHRONICLE_DB',
      last_synced_at: chronicle.last_synced_at,
      record_count: chronicle.total_sessions,
      message:
        chronicle.source === 'd1'
          ? 'Connected to Chronicle playtime sessions.'
          : chronicle.source === 'sample'
            ? 'Serving local sample playtime data.'
            : 'CHRONICLE_DB binding not migrated or unavailable.',
    },
    {
      id: 'tracker',
      name: 'Aether Tracker',
      url: getAppUrl(env, 'tracker'),
      configured: Boolean(getAppUrl(env, 'tracker')),
      reachable: tracker.restricted ? true : tracker.source !== 'unavailable',
      latency_ms: trackerRes.latency_ms,
      source: tracker.source,
      binding_name: 'TRACKER_DB',
      last_synced_at: tracker.last_synced_at,
      record_count: tracker.restricted ? null : tracker.total_pulls,
      restricted: tracker.restricted,
      message: tracker.restricted
        ? tracker.reason || 'Restricted to configured owner account.'
        : tracker.source === 'd1'
          ? 'Connected to Tracker pull history.'
          : tracker.source === 'sample'
            ? 'Serving local sample pull history.'
            : 'TRACKER_DB binding not migrated or unavailable.',
    },
  ];

  const payload: EcosystemStatusPayload = {
    checked_at: Math.floor(Date.now() / 1000),
    environment: env.ENVIRONMENT || 'development',
    tracker_restricted: tracker.restricted,
    services,
    local_probes: buildLocalProbeTargets(),
  };

  return successResponse(payload, requestId);
}
