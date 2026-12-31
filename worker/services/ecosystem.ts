import type {
  AppId,
  CustomLink,
  EcosystemApp,
  EcosystemManifest,
  LocalProbeTarget,
} from '@shared/types';
import type { Env } from '../env';

export const MANIFEST_VERSION = '1.0.0';

export function buildLocalProbeTargets(): LocalProbeTarget[] {
  return [
    {
      id: 'probe_chronicle',
      app_id: 'chronicle',
      label: 'Chronicle Desktop Companion',
      url: 'http://127.0.0.1:8765/health',
      port: 8765,
    },
    {
      id: 'probe_tracker',
      app_id: 'tracker',
      label: 'Tracker Desktop Collector',
      url: 'http://127.0.0.1:8000/api/health',
      port: 8000,
    },
  ];
}

export function normalizeBaseUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : null;
}

export function getAppUrl(env: Env, appId: AppId): string | null {
  switch (appId) {
    case 'codex':
      return normalizeBaseUrl(env.AETHER_CODEX_URL);
    case 'archive':
      return normalizeBaseUrl(env.AETHER_ARCHIVE_URL);
    case 'chronicle':
      return normalizeBaseUrl(env.AETHER_CHRONICLE_URL);
    case 'tracker':
      return normalizeBaseUrl(env.AETHER_TRACKER_URL);
    default:
      return null;
  }
}

export function buildCoreEcosystemApps(env: Env): EcosystemApp[] {
  const codexUrl = getAppUrl(env, 'codex');
  const archiveUrl = getAppUrl(env, 'archive');
  const chronicleUrl = getAppUrl(env, 'chronicle');
  const trackerUrl = getAppUrl(env, 'tracker');

  return [
    {
      id: 'nexus',
      name: 'Aether Nexus',
      short_name: 'Nexus',
      tagline: 'Command deck & constellation hub',
      url: null,
      internal_path: '/',
      accent_token: 'var(--accent)',
      icon: 'compass',
      kind: 'hub',
      configured: true,
      read_only: false,
      health_url: '/v1/health',
    },
    {
      id: 'codex',
      name: 'Aether Codex',
      short_name: 'Codex',
      tagline: 'Media, games, books, notes & vault',
      url: codexUrl,
      internal_path: '/calendar?source=codex',
      accent_token: 'var(--app-codex)',
      icon: 'library',
      kind: 'core',
      configured: Boolean(codexUrl),
      read_only: true,
      health_url: codexUrl ? `${codexUrl}/v1/health` : null,
    },
    {
      id: 'archive',
      name: 'Aether Archive',
      short_name: 'Archive',
      tagline: 'Guides, instructions & patch calendar',
      url: archiveUrl,
      internal_path: '/calendar?source=archive',
      accent_token: 'var(--app-archive)',
      icon: 'book-open',
      kind: 'core',
      configured: Boolean(archiveUrl),
      read_only: true,
      health_url: archiveUrl ? `${archiveUrl}/v1/health` : null,
    },
    {
      id: 'chronicle',
      name: 'Aether Chronicle',
      short_name: 'Chronicle',
      tagline: 'Synced PC playtime & sessions',
      url: chronicleUrl,
      internal_path: '/games',
      accent_token: 'var(--app-chronicle)',
      icon: 'clock',
      kind: 'core',
      configured: Boolean(chronicleUrl),
      read_only: true,
      health_url: chronicleUrl ? `${chronicleUrl}/v1/health` : null,
      local_probe_url: 'http://127.0.0.1:8765/health',
      local_probe_label: 'Chronicle Desktop (8765)',
    },
    {
      id: 'tracker',
      name: 'Aether Tracker',
      short_name: 'Tracker',
      tagline: 'Gacha pull history & pity gauges',
      url: trackerUrl,
      internal_path: '/games',
      accent_token: 'var(--app-tracker)',
      icon: 'sparkles',
      kind: 'core',
      configured: Boolean(trackerUrl),
      read_only: true,
      health_url: trackerUrl ? `${trackerUrl}/api/health` : null,
      local_probe_url: 'http://127.0.0.1:8000/api/health',
      local_probe_label: 'Tracker Desktop (8000)',
    },
  ];
}

export function buildEcosystemManifest(
  request: Request,
  env: Env,
  satellites: CustomLink[] = []
): EcosystemManifest {
  const origin = new URL(request.url).origin;
  const manifestUrl = `${origin}/v1/ecosystem`;

  const htmlSnippet = `<!-- Aether Ecosystem 9-Dot Switcher Manifest -->
<link rel="aether-ecosystem" href="${manifestUrl}" />
<script defer src="${origin}/ecosystem-switcher.js" data-manifest="${manifestUrl}"></script>`;

  const scriptSnippet = `const res = await fetch('${manifestUrl}');
const { data } = await res.json();
// data.apps -> core Aether apps; data.satellites -> custom links`;

  return {
    version: MANIFEST_VERSION,
    name: 'Aether Ecosystem',
    generated_at: Math.floor(Date.now() / 1000),
    hub_url: origin,
    apps: buildCoreEcosystemApps(env),
    satellites,
    embed: {
      manifest_url: manifestUrl,
      script_snippet: scriptSnippet,
      html_snippet: htmlSnippet,
      version: MANIFEST_VERSION,
    },
  };
}
