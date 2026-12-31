import type {
  AuthUser,
  CalendarResponse,
  GameDossier,
  GameLink,
  GameListItem,
  GameListResponse,
  OverviewAppCard,
  OverviewGameSpotlight,
  OverviewPayload,
} from '@shared/types';
import type { Env, JwtClaims } from '../env';
import {
  findCodexMatch,
  getUserCustomLinks,
  getUserGameLinks,
  getUserPins,
  readArchiveSnapshot,
  readChronicleSnapshot,
  readCodexSnapshot,
  readTrackerSnapshot,
  resolveGameLink,
} from '../services/connectors';
import { getAppUrl } from '../services/ecosystem';
import { errorResponse, successResponse } from '../utils/response';
import { normalizeSlugOrAlias } from '../utils/validation';

function matchTrackerGame(
  byGame: Map<string, {
    game_id: string;
    total_pulls: number;
    top_rarity_count: number;
    avg_pity: number | null;
    last_synced_at: string | null;
    pity_groups: GameDossier['tracker']['pity_groups'];
    recent_notable_pulls: GameDossier['tracker']['recent_notable_pulls'];
  }>,
  link: GameLink
) {
  const candidates = [link.tracker_game_id, link.slug, link.display_name].filter(
    (v): v is string => Boolean(v)
  );
  for (const cand of candidates) {
    const exact = byGame.get(cand.toLowerCase());
    if (exact) return exact;
    const norm = normalizeSlugOrAlias(cand);
    for (const [key, val] of byGame.entries()) {
      if (normalizeSlugOrAlias(key) === norm) return val;
    }
  }
  return null;
}

function matchChronicleGame(
  byName: Map<string, {
    game_name: string;
    total_seconds: number;
    session_count: number;
    last_played_at: string | null;
    recent_sessions: GameDossier['chronicle']['recent_sessions'];
  }>,
  link: GameLink
) {
  const candidates = [link.chronicle_game_name, link.display_name, link.slug].filter(
    (v): v is string => Boolean(v)
  );
  for (const cand of candidates) {
    const exact = byName.get(cand.toLowerCase());
    if (exact) return exact;
    const norm = normalizeSlugOrAlias(cand);
    for (const [key, val] of byName.entries()) {
      if (normalizeSlugOrAlias(key) === norm) return val;
    }
  }
  return null;
}

function matchArchivePage(
  bySlug: Map<string, {
    page_slug: string;
    page_title: string;
    page_summary: string;
    resource_count: number;
    guides: GameDossier['archive']['guides'];
  }>,
  link: GameLink
) {
  const candidates = [link.archive_section_slug, link.slug, link.display_name].filter(
    (v): v is string => Boolean(v)
  );
  for (const cand of candidates) {
    const exact = bySlug.get(cand.toLowerCase());
    if (exact) return exact;
    const norm = normalizeSlugOrAlias(cand);
    for (const [key, val] of bySlug.entries()) {
      if (normalizeSlugOrAlias(key) === norm || normalizeSlugOrAlias(val.page_title) === norm) {
        return val;
      }
    }
  }
  return null;
}

function formatHoursShort(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export async function handleOverviewRoutes(
  request: Request,
  env: Env,
  requestId: string,
  pathname: string,
  claims: JwtClaims
): Promise<Response | null> {
  if (request.method !== 'GET') return null;

  const userId = claims.sub;

  // ── GET /v1/overview ─────────────────────────────────────────────
  if (pathname === '/v1/overview') {
    const [pinsRes, linksRes, gameLinksRes] = await Promise.all([
      getUserPins(env, userId),
      getUserCustomLinks(env, userId),
      getUserGameLinks(env, userId),
    ]);

    const [codex, archive, chronicle, tracker] = await Promise.all([
      readCodexSnapshot(env, userId),
      readArchiveSnapshot(env, gameLinksRes.links),
      readChronicleSnapshot(env, userId),
      readTrackerSnapshot(env, claims),
    ]);

    const mergedCalendar = [...archive.calendar_events, ...codex.airing_events].sort(
      (a, b) => a.start_at - b.start_at
    );
    const nowSec = Math.floor(Date.now() / 1000);
    const upcomingEvents = mergedCalendar.filter((e) => e.start_at >= nowSec - 3600).slice(0, 8);

    const games: OverviewGameSpotlight[] = gameLinksRes.links.map((link) => {
      const tr = tracker.restricted ? null : matchTrackerGame(tracker.by_game, link);
      const ch = matchChronicleGame(chronicle.by_name, link);
      const ar = matchArchivePage(archive.by_slug, link);
      const cx = findCodexMatch(codex, link);
      const primaryPity = tr?.pity_groups[0] || null;
      const nextEv =
        upcomingEvents.find((e) => e.game_slug === link.slug) ||
        mergedCalendar.find((e) => e.game_slug === link.slug) ||
        null;

      return {
        slug: link.slug,
        display_name: link.display_name,
        accent: link.accent,
        playtime_seconds: ch?.total_seconds || 0,
        session_count: ch?.session_count || 0,
        last_played_at: ch?.last_played_at || null,
        total_pulls: tracker.restricted ? null : tr?.total_pulls ?? 0,
        current_pity: tracker.restricted ? null : primaryPity?.current_pity ?? null,
        soft_pity: tracker.restricted ? null : primaryPity?.soft_pity ?? null,
        guaranteed: tracker.restricted ? null : primaryPity?.guaranteed ?? null,
        tracker_restricted: tracker.restricted,
        guide_count: ar?.guides.length || 0,
        upcoming_event_title: nextEv?.title || null,
        upcoming_event_at: nextEv?.start_at || null,
        map_url: link.map_url,
        sources: {
          tracker: tracker.source,
          chronicle: chronicle.source,
          archive: archive.source,
          codex: cx.entry || cx.notes.length > 0 ? codex.source : codex.source,
        },
      };
    });

    const codexTotal =
      codex.media_count + codex.games_count + codex.books_count + codex.notes_count;

    const apps: OverviewAppCard[] = [
      {
        id: 'codex',
        name: 'Aether Codex',
        tagline: 'Media, games, books, notes & vault',
        url: getAppUrl(env, 'codex'),
        internal_path: '/calendar?source=codex',
        accent_token: 'var(--app-codex)',
        source: codex.source,
        last_updated_at: null,
        headline_value: String(codexTotal),
        headline_label: 'Library entries',
        metrics: [
          { label: 'Media', value: codex.media_count },
          { label: 'Notes', value: codex.notes_count },
          { label: 'Books', value: codex.books_count },
        ],
      },
      {
        id: 'archive',
        name: 'Aether Archive',
        tagline: 'Guides, instructions & patch calendar',
        url: getAppUrl(env, 'archive'),
        internal_path: '/calendar?source=archive',
        accent_token: 'var(--app-archive)',
        source: archive.source,
        last_updated_at: null,
        headline_value: String(archive.guide_count),
        headline_label: 'Indexed guides',
        metrics: [
          { label: 'Hubs', value: archive.page_count },
          { label: 'Events', value: archive.calendar_events.length },
        ],
      },
      {
        id: 'chronicle',
        name: 'Aether Chronicle',
        tagline: 'Synced PC playtime & sessions',
        url: getAppUrl(env, 'chronicle'),
        internal_path: '/games',
        accent_token: 'var(--app-chronicle)',
        source: chronicle.source,
        last_updated_at: chronicle.last_synced_at,
        headline_value: formatHoursShort(chronicle.total_seconds),
        headline_label: 'Logged playtime',
        metrics: [
          { label: 'Sessions', value: chronicle.total_sessions },
          { label: 'Games', value: chronicle.tracked_games },
        ],
      },
      {
        id: 'tracker',
        name: 'Aether Tracker',
        tagline: 'Gacha pull history & pity gauges',
        url: getAppUrl(env, 'tracker'),
        internal_path: '/games',
        accent_token: 'var(--app-tracker)',
        source: tracker.source,
        restricted: tracker.restricted,
        last_updated_at: tracker.last_synced_at,
        headline_value: tracker.restricted ? 'Restricted' : String(tracker.total_pulls),
        headline_label: tracker.restricted ? 'Owner-only data' : 'Synced pulls',
        metrics: tracker.restricted
          ? [{ label: 'Access', value: 'Owner only' }]
          : [
              { label: 'Top rarity', value: tracker.top_rarity_count, sensitive: true },
              { label: 'Games', value: tracker.by_game.size },
            ],
      },
    ];

    const user: AuthUser = {
      id: claims.sub,
      email: claims.email || '',
      name: claims.name || null,
      picture: null,
    };

    const payload: OverviewPayload = {
      generated_at: nowSec,
      user,
      stats: {
        total_tracked_games: gameLinksRes.links.length,
        total_playtime_seconds: chronicle.total_seconds,
        total_pulls: tracker.restricted ? null : tracker.total_pulls,
        total_guides: archive.guide_count,
        total_codex_items: codexTotal,
        upcoming_events_count: upcomingEvents.length,
        tracker_restricted: tracker.restricted,
      },
      apps,
      pins: pinsRes.pins,
      games,
      upcoming: upcomingEvents,
      satellites: linksRes.links,
      sources: {
        nexus: gameLinksRes.source,
        codex: codex.source,
        archive: archive.source,
        chronicle: chronicle.source,
        tracker: tracker.source,
      },
    };

    return successResponse(payload, requestId);
  }

  // ── GET /v1/calendar ─────────────────────────────────────────────
  if (pathname === '/v1/calendar') {
    const url = new URL(request.url);
    const sourceFilter = (url.searchParams.get('source') || 'all').toLowerCase();
    const { links: gameLinks } = await getUserGameLinks(env, userId);

    const [archive, codex] = await Promise.all([
      readArchiveSnapshot(env, gameLinks),
      readCodexSnapshot(env, userId),
    ]);

    let events = [...archive.calendar_events, ...codex.airing_events];
    if (sourceFilter === 'archive' || sourceFilter === 'codex') {
      events = events.filter((e) => e.source === sourceFilter);
    }
    events.sort((a, b) => a.start_at - b.start_at);

    const payload: CalendarResponse = {
      generated_at: Math.floor(Date.now() / 1000),
      events,
      sources: {
        archive: archive.source,
        codex: codex.source,
      },
    };
    return successResponse(payload, requestId);
  }

  // ── GET /v1/games ────────────────────────────────────────────────
  if (pathname === '/v1/games') {
    const gameLinksRes = await getUserGameLinks(env, userId);
    const [codex, archive, chronicle, tracker] = await Promise.all([
      readCodexSnapshot(env, userId),
      readArchiveSnapshot(env, gameLinksRes.links),
      readChronicleSnapshot(env, userId),
      readTrackerSnapshot(env, claims),
    ]);

    const games: GameListItem[] = gameLinksRes.links.map((link) => {
      const tr = tracker.restricted ? null : matchTrackerGame(tracker.by_game, link);
      const ch = matchChronicleGame(chronicle.by_name, link);
      const ar = matchArchivePage(archive.by_slug, link);
      const cx = findCodexMatch(codex, link);
      const primaryPity = tr?.pity_groups[0] || null;
      const evCount = archive.calendar_events.filter((e) => e.game_slug === link.slug).length;

      return {
        link,
        playtime_seconds: ch?.total_seconds || 0,
        session_count: ch?.session_count || 0,
        last_played_at: ch?.last_played_at || null,
        total_pulls: tracker.restricted ? null : tr?.total_pulls ?? 0,
        current_pity: tracker.restricted ? null : primaryPity?.current_pity ?? null,
        hard_pity: tracker.restricted ? null : primaryPity?.hard_pity ?? null,
        guaranteed: tracker.restricted ? null : primaryPity?.guaranteed ?? null,
        tracker_restricted: tracker.restricted,
        guide_count: ar?.guides.length || 0,
        codex_status: cx.entry?.status || null,
        codex_rating: cx.entry?.rating ?? null,
        upcoming_event_count: evCount,
        sources: {
          tracker: tracker.source,
          chronicle: chronicle.source,
          archive: archive.source,
          codex: codex.source,
        },
      };
    });

    const payload: GameListResponse = {
      games,
      tracker_restricted: tracker.restricted,
      sources: {
        nexus: gameLinksRes.source,
        tracker: tracker.source,
        chronicle: chronicle.source,
        archive: archive.source,
        codex: codex.source,
      },
    };
    return successResponse(payload, requestId);
  }

  // ── GET /v1/games/:slug ──────────────────────────────────────────
  const dossierMatch = pathname.match(/^\/v1\/games\/([^/]+)$/);
  if (dossierMatch) {
    const rawSlug = decodeURIComponent(dossierMatch[1]);
    const gameLinksRes = await getUserGameLinks(env, userId);
    const link = resolveGameLink(gameLinksRes.links, rawSlug);

    if (!link) {
      return errorResponse('GAME_NOT_FOUND', `No linked game matches "${rawSlug}".`, requestId, 404);
    }

    const [codex, archive, chronicle, tracker, customLinksRes] = await Promise.all([
      readCodexSnapshot(env, userId),
      readArchiveSnapshot(env, gameLinksRes.links),
      readChronicleSnapshot(env, userId),
      readTrackerSnapshot(env, claims),
      getUserCustomLinks(env, userId),
    ]);

    const tr = tracker.restricted ? null : matchTrackerGame(tracker.by_game, link);
    const ch = matchChronicleGame(chronicle.by_name, link);
    const ar = matchArchivePage(archive.by_slug, link);
    const cx = findCodexMatch(codex, link);
    const archiveEvents = archive.calendar_events.filter((e) => e.game_slug === link.slug);

    const satellites: GameDossier['satellites'] = [];
    if (link.map_url) {
      satellites.push({ label: `${link.display_name} Map`, url: link.map_url, kind: 'map' });
    }
    const lowerName = link.display_name.toLowerCase();
    const shortSlug = link.slug.replace(/-/g, ' ');
    for (const cLink of customLinksRes.links) {
      if (link.map_url && cLink.url === link.map_url) continue;
      const hay = `${cLink.name} ${cLink.description || ''}`.toLowerCase();
      if (hay.includes(lowerName) || hay.includes(shortSlug)) {
        satellites.push({ label: cLink.name, url: cLink.url, kind: 'custom' });
      }
    }

    const dossier: GameDossier = {
      link,
      tracker: {
        source: tracker.source,
        restricted: tracker.restricted,
        reason: tracker.reason,
        game_id: tr?.game_id || link.tracker_game_id,
        total_pulls: tr?.total_pulls || 0,
        top_rarity_count: tr?.top_rarity_count || 0,
        avg_pity: tr?.avg_pity ?? null,
        last_synced_at: tr?.last_synced_at || tracker.last_synced_at,
        pity_groups: tr?.pity_groups || [],
        recent_notable_pulls: tr?.recent_notable_pulls || [],
        url: getAppUrl(env, 'tracker'),
      },
      chronicle: {
        source: chronicle.source,
        game_name: ch?.game_name || link.chronicle_game_name,
        total_seconds: ch?.total_seconds || 0,
        session_count: ch?.session_count || 0,
        avg_session_seconds:
          ch && ch.session_count > 0 ? Math.round(ch.total_seconds / ch.session_count) : 0,
        last_played_at: ch?.last_played_at || null,
        recent_sessions: ch?.recent_sessions || [],
        url: getAppUrl(env, 'chronicle'),
      },
      archive: {
        source: archive.source,
        page_slug: ar?.page_slug || link.archive_section_slug,
        page_title: ar?.page_title || link.display_name,
        page_summary: ar?.page_summary || null,
        guide_count: ar?.guides.length || 0,
        resource_count: ar?.resource_count || 0,
        guides: ar?.guides || [],
        upcoming_events: archiveEvents,
        url: getAppUrl(env, 'archive'),
      },
      codex: {
        source: codex.source,
        query: link.codex_query,
        game_entry: cx.entry,
        related_notes: cx.notes,
        url: getAppUrl(env, 'codex'),
      },
      satellites,
    };

    return successResponse(dossier, requestId);
  }

  return null;
}
