import type { SearchResponse, SearchResult, SearchSource } from '@shared/types';
import type { Env, JwtClaims } from '../env';
import {
  getUserCustomLinks,
  getUserGameLinks,
  getUserPins,
  readArchiveSnapshot,
  readChronicleSnapshot,
  readCodexSnapshot,
  readTrackerSnapshot,
} from '../services/connectors';
import { getAppUrl } from '../services/ecosystem';
import { successResponse } from '../utils/response';
import { sanitizeString } from '../utils/validation';

function matches(queryLower: string, ...fields: Array<string | null | undefined>): boolean {
  return fields.some((f) => f && f.toLowerCase().includes(queryLower));
}

function emptyGroups(): Record<SearchSource, SearchResult[]> {
  return {
    games: [],
    archive: [],
    codex: [],
    chronicle: [],
    tracker: [],
    links: [],
    pins: [],
  };
}

export async function handleSearchRoutes(
  request: Request,
  env: Env,
  requestId: string,
  pathname: string,
  claims: JwtClaims
): Promise<Response | null> {
  if (request.method !== 'GET' || pathname !== '/v1/search') return null;

  const url = new URL(request.url);
  const query = sanitizeString(url.searchParams.get('q') || '', 100);
  const qLower = query.toLowerCase();
  const userId = claims.sub;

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

  const groups = emptyGroups();

  if (!query) {
    const response: SearchResponse = {
      query: '',
      total: 0,
      results: [],
      groups,
      sources: {
        codex: codex.source,
        archive: archive.source,
        chronicle: chronicle.source,
        tracker: tracker.source,
        nexus: gameLinksRes.source,
      },
      tracker_restricted: tracker.restricted,
    };
    return successResponse(response, requestId);
  }

  // 1. Linked Games
  for (const g of gameLinksRes.links) {
    if (
      matches(
        qLower,
        g.display_name,
        g.slug,
        g.tracker_game_id,
        g.chronicle_game_name,
        g.archive_section_slug,
        g.codex_query
      )
    ) {
      groups.games.push({
        id: `game_${g.slug}`,
        source: 'games',
        category: 'Game Dossier',
        title: g.display_name,
        subtitle: 'Cross-ecosystem game view',
        snippet: `Linked across ${[
          g.tracker_game_id ? 'Tracker' : null,
          g.chronicle_game_name ? 'Chronicle' : null,
          g.archive_section_slug ? 'Archive' : null,
          g.codex_query ? 'Codex' : null,
        ]
          .filter(Boolean)
          .join(', ')}`,
        href: `/games/${g.slug}`,
        external: false,
        accent_token: 'var(--accent)',
        data_source: gameLinksRes.source,
      });
    }
  }

  // 2. Pins
  for (const p of pinsRes.pins) {
    if (matches(qLower, p.title, p.subtitle, p.href)) {
      groups.pins.push({
        id: `pin_${p.id}`,
        source: 'pins',
        category: 'Pinned',
        title: p.title,
        subtitle: p.subtitle,
        snippet: null,
        href: p.href,
        external: p.href.startsWith('http'),
        accent_token: 'var(--gold)',
        data_source: pinsRes.source,
      });
    }
  }

  // 3. Custom Links / Satellites
  for (const l of linksRes.links) {
    if (matches(qLower, l.name, l.description, l.category, l.url)) {
      groups.links.push({
        id: `link_${l.id}`,
        source: 'links',
        category: l.category,
        title: l.name,
        subtitle: l.description,
        snippet: l.url,
        href: l.url,
        external: l.url.startsWith('http'),
        accent_token: 'var(--app-satellite)',
        data_source: linksRes.source,
      });
    }
  }

  // 4. Archive Guides & Calendar
  for (const page of archive.by_slug.values()) {
    for (const guide of page.guides) {
      if (matches(qLower, guide.title, guide.summary, guide.category, page.page_title)) {
        const linkedGame = gameLinksRes.links.find(
          (gl) => gl.archive_section_slug === page.page_slug
        );
        groups.archive.push({
          id: `arch_${guide.id}`,
          source: 'archive',
          category: guide.category || 'Guide',
          title: guide.title,
          subtitle: page.page_title,
          snippet: guide.summary,
          href: linkedGame ? `/games/${linkedGame.slug}` : guide.href || '/calendar?source=archive',
          external: Boolean(!linkedGame && guide.href && guide.href.startsWith('http')),
          accent_token: 'var(--app-archive)',
          data_source: archive.source,
        });
      }
    }
  }
  for (const ev of archive.calendar_events) {
    if (matches(qLower, ev.title, ev.subtitle, ev.notes, ev.phase_label)) {
      groups.archive.push({
        id: `arch_ev_${ev.id}`,
        source: 'archive',
        category: 'Calendar',
        title: ev.title,
        subtitle: ev.group_label,
        snippet: ev.notes,
        href: ev.href || '/calendar?source=archive',
        external: Boolean(ev.href && ev.href.startsWith('http')),
        accent_token: 'var(--app-archive)',
        data_source: ev.data_source,
      });
    }
  }

  // 5. Codex (real FTS5 when available on AUTH_DB, plus in-memory snapshot search)
  const codexUrl = getAppUrl(env, 'codex');
  let codexFtsHit = false;
  try {
    const ftsQuery = query
      .replace(/["'()*]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => `"${term}"*`)
      .join(' AND ');
    if (ftsQuery) {
      const { results: ftsRows } = await env.AUTH_DB.prepare(
        `SELECT item_id, section, title, content, snippet(search_fts, 4, '', '', '...', 14) as snippet
         FROM search_fts
         WHERE user_id = ? AND search_fts MATCH ?
         LIMIT 12;`
      )
        .bind(userId, ftsQuery)
        .all<{ item_id: string; section: string; title: string; snippet: string | null }>();
      for (const r of ftsRows || []) {
        codexFtsHit = true;
        groups.codex.push({
          id: `cx_fts_${r.item_id}`,
          source: 'codex',
          category: r.section || 'Codex',
          title: r.title,
          subtitle: `Aether Codex · ${r.section}`,
          snippet: r.snippet,
          href: codexUrl || '/calendar?source=codex',
          external: Boolean(codexUrl),
          accent_token: 'var(--app-codex)',
          data_source: 'd1',
        });
      }
    }
  } catch {
    // FTS5 table optional / unavailable in minimal local DBs
  }

  if (!codexFtsHit) {
    for (const g of codex.games_by_title.values()) {
      if (matches(qLower, g.title, g.notes, g.status)) {
        const linked = gameLinksRes.links.find((gl) =>
          matches(g.title.toLowerCase(), gl.codex_query, gl.display_name, gl.slug)
        );
        groups.codex.push({
          id: `cx_game_${g.id}`,
          source: 'codex',
          category: 'Codex Game',
          title: g.title,
          subtitle: `${g.platform.toUpperCase()} · ${g.status}`,
          snippet: g.notes,
          href: linked ? `/games/${linked.slug}` : codexUrl || '/games',
          external: Boolean(!linked && codexUrl),
          accent_token: 'var(--app-codex)',
          data_source: codex.source,
        });
      }
    }
    for (const n of codex.notes) {
      if (matches(qLower, n.title, n.snippet)) {
        groups.codex.push({
          id: `cx_note_${n.id}`,
          source: 'codex',
          category: 'Note',
          title: n.title,
          subtitle: 'Aether Codex',
          snippet: n.snippet,
          href: n.href || codexUrl || '/calendar?source=codex',
          external: Boolean(n.href && n.href.startsWith('http')),
          accent_token: 'var(--app-codex)',
          data_source: codex.source,
        });
      }
    }
    for (const ev of codex.airing_events) {
      if (matches(qLower, ev.title, ev.notes)) {
        groups.codex.push({
          id: `cx_air_${ev.id}`,
          source: 'codex',
          category: 'Airing',
          title: ev.title,
          subtitle: 'Scheduled broadcast',
          snippet: ev.notes,
          href: '/calendar?source=codex',
          external: false,
          accent_token: 'var(--app-codex)',
          data_source: ev.data_source,
        });
      }
    }
  }

  // 6. Chronicle Games
  for (const ch of chronicle.by_name.values()) {
    if (matches(qLower, ch.game_name)) {
      const linked = gameLinksRes.links.find(
        (gl) => gl.chronicle_game_name?.toLowerCase() === ch.game_name.toLowerCase()
      );
      const hrs = Math.floor(ch.total_seconds / 3600);
      groups.chronicle.push({
        id: `ch_${ch.game_name}`,
        source: 'chronicle',
        category: 'Playtime',
        title: ch.game_name,
        subtitle: `${hrs}h logged across ${ch.session_count} sessions`,
        snippet: null,
        href: linked ? `/games/${linked.slug}` : '/games',
        external: false,
        accent_token: 'var(--app-chronicle)',
        data_source: chronicle.source,
      });
    }
  }

  // 7. Tracker Pulls (respect owner gating!)
  if (!tracker.restricted) {
    for (const tr of tracker.by_game.values()) {
      const linked = gameLinksRes.links.find(
        (gl) => gl.tracker_game_id?.toLowerCase() === tr.game_id.toLowerCase()
      );
      if (matches(qLower, tr.game_id, linked?.display_name)) {
        groups.tracker.push({
          id: `tr_game_${tr.game_id}`,
          source: 'tracker',
          category: 'Pull History',
          title: linked?.display_name || tr.game_id,
          subtitle: `${tr.total_pulls} synced pulls`,
          snippet: tr.pity_groups[0]
            ? `${tr.pity_groups[0].label}: ${tr.pity_groups[0].current_pity} pity`
            : null,
          href: linked ? `/games/${linked.slug}` : '/games',
          external: false,
          accent_token: 'var(--app-tracker)',
          data_source: tracker.source,
        });
      }
      for (const pull of tr.recent_notable_pulls) {
        if (matches(qLower, pull.item_name, pull.banner_name, tr.game_id)) {
          groups.tracker.push({
            id: `tr_pull_${pull.id}`,
            source: 'tracker',
            category: `${pull.rarity}★ Pull`,
            title: pull.item_name,
            subtitle: pull.banner_name || tr.game_id,
            snippet: pull.pity !== null ? `Pulled at pity ${pull.pity}` : null,
            href: linked ? `/games/${linked.slug}` : '/games',
            external: false,
            accent_token: 'var(--app-tracker)',
            data_source: tracker.source,
          });
        }
      }
    }
  }

  const orderedSources: SearchSource[] = [
    'games',
    'pins',
    'archive',
    'tracker',
    'chronicle',
    'codex',
    'links',
  ];
  const results: SearchResult[] = [];
  for (const s of orderedSources) {
    results.push(...groups[s].slice(0, 8));
  }

  const payload: SearchResponse = {
    query,
    total: results.length,
    results,
    groups,
    sources: {
      codex: codex.source,
      archive: archive.source,
      chronicle: chronicle.source,
      tracker: tracker.source,
      nexus: gameLinksRes.source,
    },
    tracker_restricted: tracker.restricted,
  };

  return successResponse(payload, requestId);
}
