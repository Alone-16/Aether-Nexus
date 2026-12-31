import type {
  ArchiveGuideSummary,
  CalendarEvent,
  ChronicleSessionSummary,
  CodexGameSummary,
  CustomLink,
  DataSource,
  GameLink,
  PinItem,
  TrackerPityGroup,
  TrackerPullSummary,
  UserPreferences,
} from '@shared/types';
import type { Env, JwtClaims } from '../env';
import { checkTrackerAccess } from './access';
import { getAppUrl } from './ecosystem';
import {
  buildDefaultCustomLinks,
  buildDefaultGameLinks,
  buildDefaultPins,
  getSampleArchiveGames,
  getSampleCalendarEvents,
  getSampleChronicleGames,
  getSampleCodexGames,
  getSampleTrackerGames,
} from './sampleData';
import { normalizeSlugOrAlias, slugify } from '../utils/validation';

function allowSampleFallback(env: Env): boolean {
  const environment = (env.ENVIRONMENT || 'development').trim().toLowerCase();
  return environment !== 'production';
}

function emptyFallbackSource(env: Env): DataSource {
  return allowSampleFallback(env) ? 'sample' : 'unavailable';
}

// ── NEXUS_DB Helpers (Read/Write User State) ───────────────────────

interface PrefRow {
  user_id: string;
  theme_id: UserPreferences['theme_id'];
  default_view: UserPreferences['default_view'];
  privacy_blur: number;
  show_local_probes: number;
  updated_at: number;
}

export async function getUserPreferences(env: Env, userId: string): Promise<{
  prefs: UserPreferences;
  source: DataSource;
}> {
  const defaults: UserPreferences = {
    user_id: userId,
    theme_id: 'obsidian',
    default_view: 'deck',
    privacy_blur: false,
    show_local_probes: false,
    updated_at: Math.floor(Date.now() / 1000),
  };

  try {
    const row = await env.NEXUS_DB.prepare(
      `SELECT user_id, theme_id, default_view, privacy_blur, show_local_probes, updated_at
       FROM user_preferences WHERE user_id = ?;`
    )
      .bind(userId)
      .first<PrefRow>();

    if (!row) return { prefs: defaults, source: 'd1' };
    return {
      prefs: {
        user_id: row.user_id,
        theme_id: row.theme_id,
        default_view: row.default_view,
        privacy_blur: Boolean(row.privacy_blur),
        show_local_probes: Boolean(row.show_local_probes),
        updated_at: Number(row.updated_at),
      },
      source: 'd1',
    };
  } catch (err) {
    console.warn('[NEXUS_DB preferences fallback]', (err as Error).message);
    return { prefs: defaults, source: emptyFallbackSource(env) };
  }
}

export async function getUserPins(env: Env, userId: string): Promise<{
  pins: PinItem[];
  source: DataSource;
}> {
  try {
    const { results } = await env.NEXUS_DB.prepare(
      `SELECT id, user_id, title, subtitle, app_id, href, icon, sort_order, created_at
       FROM pinned_items WHERE user_id = ?
       ORDER BY sort_order ASC, created_at ASC;`
    )
      .bind(userId)
      .all<PinItem>();

    return { pins: results || [], source: 'd1' };
  } catch (err) {
    console.warn('[NEXUS_DB pins fallback]', (err as Error).message);
    if (allowSampleFallback(env)) {
      return { pins: buildDefaultPins(userId, Math.floor(Date.now() / 1000)), source: 'sample' };
    }
    return { pins: [], source: 'unavailable' };
  }
}

export async function getUserCustomLinks(env: Env, userId: string): Promise<{
  links: CustomLink[];
  source: DataSource;
}> {
  try {
    const { results } = await env.NEXUS_DB.prepare(
      `SELECT id, user_id, name, url, description, category, accent, icon, status_url, sort_order, created_at
       FROM custom_links WHERE user_id = ?
       ORDER BY sort_order ASC, created_at ASC;`
    )
      .bind(userId)
      .all<CustomLink>();

    return { links: results || [], source: 'd1' };
  } catch (err) {
    console.warn('[NEXUS_DB custom_links fallback]', (err as Error).message);
    if (allowSampleFallback(env)) {
      return {
        links: buildDefaultCustomLinks(userId, Math.floor(Date.now() / 1000)),
        source: 'sample',
      };
    }
    return { links: [], source: 'unavailable' };
  }
}

export async function getUserGameLinks(env: Env, userId: string): Promise<{
  links: GameLink[];
  source: DataSource;
}> {
  try {
    const { results } = await env.NEXUS_DB.prepare(
      `SELECT id, user_id, slug, display_name, tracker_game_id, chronicle_game_name,
              archive_section_slug, codex_query, map_url, accent, sort_order
       FROM game_links WHERE user_id = ?
       ORDER BY sort_order ASC, display_name ASC;`
    )
      .bind(userId)
      .all<GameLink>();

    if (results && results.length > 0) {
      return { links: results, source: 'd1' };
    }
    // User has no saved aliases yet; return empty real array in prod or starter aliases?
    // Keep empty if explicitly D1-backed, wait: for fresh registered user in local dev, seed starter links on register or fallback only on error.
    return { links: [], source: 'd1' };
  } catch (err) {
    console.warn('[NEXUS_DB game_links fallback]', (err as Error).message);
    if (allowSampleFallback(env)) {
      return { links: buildDefaultGameLinks(userId), source: 'sample' };
    }
    return { links: [], source: 'unavailable' };
  }
}

export function resolveGameLink(links: GameLink[], rawSlug: string): GameLink | null {
  const cleaned = rawSlug.trim();
  if (!cleaned) return null;
  const slugCandidate = slugify(cleaned);
  const normCandidate = normalizeSlugOrAlias(cleaned);

  // 1. Exact slug match
  const exact = links.find((l) => l.slug.toLowerCase() === cleaned.toLowerCase());
  if (exact) return exact;

  // 2. Slugified match (handles silver_palace -> silver-palace)
  const slugged = links.find((l) => slugify(l.slug) === slugCandidate);
  if (slugged) return slugged;

  // 3. Cross-app alias match (tracker_game_id, archive_section_slug, chronicle_game_name, display_name, codex_query)
  return (
    links.find((l) => {
      const candidates = [
        l.slug,
        l.display_name,
        l.tracker_game_id,
        l.chronicle_game_name,
        l.archive_section_slug,
        l.codex_query,
      ];
      return candidates.some((c) => c && normalizeSlugOrAlias(c) === normCandidate);
    }) || null
  );
}

// ── External D1 Adapters (STRICTLY READ-ONLY) ──────────────────────

export interface TrackerSnapshot {
  source: DataSource;
  restricted: boolean;
  reason: string | null;
  total_pulls: number;
  top_rarity_count: number;
  last_synced_at: string | null;
  by_game: Map<
    string,
    {
      game_id: string;
      total_pulls: number;
      top_rarity_count: number;
      avg_pity: number | null;
      last_synced_at: string | null;
      pity_groups: TrackerPityGroup[];
      recent_notable_pulls: TrackerPullSummary[];
    }
  >;
}

export async function readTrackerSnapshot(
  env: Env,
  claims: JwtClaims
): Promise<TrackerSnapshot> {
  const access = checkTrackerAccess(claims, env);
  if (!access.allowed) {
    return {
      source: 'd1',
      restricted: true,
      reason: access.reason,
      total_pulls: 0,
      top_rarity_count: 0,
      last_synced_at: null,
      by_game: new Map(),
    };
  }

  if (env.TRACKER_DB) {
    try {
      const { results: countRows } = await env.TRACKER_DB.prepare(
        `SELECT game,
                COUNT(*) as total_pulls,
                SUM(CASE WHEN COALESCE(is_top_rarity, 0) = 1 OR rarity >= 5 THEN 1 ELSE 0 END) as top_count,
                MAX(ts_ms) as last_ts
         FROM pulls
         WHERE COALESCE(is_deleted, 0) = 0
         GROUP BY game;`
      ).all<{ game: string; total_pulls: number; top_count: number; last_ts: number | null }>();

      let syncTimestamp: string | null = null;
      try {
        const syncRow = await env.TRACKER_DB.prepare(
          `SELECT value FROM sync_state WHERE key = 'last_synced_at' LIMIT 1;`
        ).first<{ value: string }>();
        syncTimestamp = syncRow?.value || null;
      } catch {
        // sync_state is optional if only 0001_initial.sql was run
      }

      const byGame = new Map<
        string,
        {
          game_id: string;
          total_pulls: number;
          top_rarity_count: number;
          avg_pity: number | null;
          last_synced_at: string | null;
          pity_groups: TrackerPityGroup[];
          recent_notable_pulls: TrackerPullSummary[];
        }
      >();

      let totalPulls = 0;
      let totalTop = 0;

      for (const row of countRows || []) {
        const count = Number(row.total_pulls || 0);
        const top = Number(row.top_count || 0);
        totalPulls += count;
        totalTop += top;

        // Fetch recent top-rarity pulls for this game
        let notable: TrackerPullSummary[] = [];
        try {
          const { results: topPulls } = await env.TRACKER_DB.prepare(
            `SELECT id, item_name, item_type, rarity, banner_name, pity, outcome, ts_ms
             FROM pulls
             WHERE game = ? AND COALESCE(is_deleted, 0) = 0 AND (COALESCE(is_top_rarity, 0) = 1 OR rarity >= 5)
             ORDER BY ts_ms DESC
             LIMIT 6;`
          )
            .bind(row.game)
            .all<{
              id: number;
              item_name: string | null;
              item_type: string | null;
              rarity: number | null;
              banner_name: string | null;
              pity: number | null;
              outcome: string | null;
              ts_ms: number;
            }>();
          notable = (topPulls || []).map((p) => ({
            id: String(p.id),
            item_name: p.item_name || 'Unknown Item',
            item_type: p.item_type || 'other',
            rarity: Number(p.rarity || 5),
            banner_name: p.banner_name,
            pity: p.pity !== null && p.pity !== undefined ? Number(p.pity) : null,
            outcome: p.outcome,
            ts_ms: Number(p.ts_ms || 0),
          }));
        } catch {
          notable = [];
        }

        // Attempt pity group extraction from read_models stats:<game>
        let pityGroups: TrackerPityGroup[] = [];
        try {
          const modelRow = await env.TRACKER_DB.prepare(
            `SELECT payload_json FROM read_models WHERE key = ? LIMIT 1;`
          )
            .bind(`stats:${row.game}`)
            .first<{ payload_json: string }>();
          if (modelRow?.payload_json) {
            const parsed = JSON.parse(modelRow.payload_json) as {
              groups?: Array<{
                id?: string;
                group_id?: string;
                label?: string;
                name?: string;
                current_pity?: number;
                pity?: number;
                soft_pity?: number;
                hard_pity?: number;
                guaranteed?: boolean;
                total_pulls?: number;
                top_rarity_count?: number;
              }>;
            };
            if (Array.isArray(parsed.groups)) {
              pityGroups = parsed.groups.map((g, idx) => ({
                id: String(g.id || g.group_id || `grp_${idx}`),
                label: String(g.label || g.name || 'Banner Pool'),
                current_pity: Number(g.current_pity ?? g.pity ?? 0),
                soft_pity: g.soft_pity !== undefined ? Number(g.soft_pity) : null,
                hard_pity: g.hard_pity !== undefined ? Number(g.hard_pity) : 80,
                guaranteed: Boolean(g.guaranteed),
                total_pulls: Number(g.total_pulls || 0),
                top_rarity_count: Number(g.top_rarity_count || 0),
              }));
            }
          }
        } catch {
          pityGroups = [];
        }

        const pityValues = notable.map((p) => p.pity).filter((v): v is number => v !== null && v > 0);
        const avgPity = pityValues.length
          ? Math.round((pityValues.reduce((a, b) => a + b, 0) / pityValues.length) * 10) / 10
          : null;

        byGame.set(row.game.toLowerCase(), {
          game_id: row.game,
          total_pulls: count,
          top_rarity_count: top,
          avg_pity: avgPity,
          last_synced_at: syncTimestamp || (row.last_ts ? new Date(row.last_ts).toISOString() : null),
          pity_groups: pityGroups,
          recent_notable_pulls: notable,
        });
      }

      if (byGame.size > 0 || !allowSampleFallback(env)) {
        return {
          source: 'd1',
          restricted: false,
          reason: null,
          total_pulls: totalPulls,
          top_rarity_count: totalTop,
          last_synced_at: syncTimestamp,
          by_game: byGame,
        };
      }
      // In local dev, migrated-but-empty external DB falls through to clearly labeled sample data.
    } catch (err) {
      console.warn('[TRACKER_DB read fallback]', (err as Error).message);
    }
  }

  if (allowSampleFallback(env)) {
    const sample = getSampleTrackerGames();
    const byGame = new Map<
      string,
      {
        game_id: string;
        total_pulls: number;
        top_rarity_count: number;
        avg_pity: number | null;
        last_synced_at: string | null;
        pity_groups: TrackerPityGroup[];
        recent_notable_pulls: TrackerPullSummary[];
      }
    >();
    let totalPulls = 0;
    let totalTop = 0;
    let latest: string | null = null;
    for (const [k, v] of Object.entries(sample)) {
      byGame.set(k, v);
      totalPulls += v.total_pulls;
      totalTop += v.top_rarity_count;
      if (!latest || v.last_synced_at > latest) latest = v.last_synced_at;
    }
    return {
      source: 'sample',
      restricted: false,
      reason: null,
      total_pulls: totalPulls,
      top_rarity_count: totalTop,
      last_synced_at: latest,
      by_game: byGame,
    };
  }

  return {
    source: 'unavailable',
    restricted: false,
    reason: 'TRACKER_DB binding is unavailable or not yet migrated.',
    total_pulls: 0,
    top_rarity_count: 0,
    last_synced_at: null,
    by_game: new Map(),
  };
}

export interface ChronicleSnapshot {
  source: DataSource;
  total_seconds: number;
  total_sessions: number;
  tracked_games: number;
  last_synced_at: string | null;
  by_name: Map<
    string,
    {
      game_name: string;
      total_seconds: number;
      session_count: number;
      last_played_at: string | null;
      recent_sessions: ChronicleSessionSummary[];
    }
  >;
}

export async function readChronicleSnapshot(
  env: Env,
  userId: string
): Promise<ChronicleSnapshot> {
  if (env.CHRONICLE_DB) {
    try {
      const { results: games } = await env.CHRONICLE_DB.prepare(
        `SELECT g.id, g.name, g.name_norm,
                COALESCE(SUM(s.duration_seconds), 0) as total_seconds,
                COUNT(s.id) as session_count,
                MAX(s.started_at) as last_played_at,
                MAX(s.synced_at) as last_synced_at
         FROM chronicle_games g
         LEFT JOIN chronicle_sessions s ON s.game_id = g.id AND s.user_id = g.user_id
         WHERE g.user_id = ? AND g.enabled = 1
         GROUP BY g.id;`
      )
        .bind(userId)
        .all<{
          id: number;
          name: string;
          name_norm: string;
          total_seconds: number;
          session_count: number;
          last_played_at: string | null;
          last_synced_at: string | null;
        }>();

      const byName = new Map<
        string,
        {
          game_name: string;
          total_seconds: number;
          session_count: number;
          last_played_at: string | null;
          recent_sessions: ChronicleSessionSummary[];
        }
      >();
      let totalSeconds = 0;
      let totalSessions = 0;
      let latestSync: string | null = null;

      for (const g of games || []) {
        const secs = Number(g.total_seconds || 0);
        const sessCount = Number(g.session_count || 0);
        totalSeconds += secs;
        totalSessions += sessCount;
        if (g.last_synced_at && (!latestSync || g.last_synced_at > latestSync)) {
          latestSync = g.last_synced_at;
        }

        let recentSessions: ChronicleSessionSummary[] = [];
        try {
          const { results: sRows } = await env.CHRONICLE_DB.prepare(
            `SELECT id, started_at, ended_at, duration_seconds, source_device, status
             FROM chronicle_sessions
             WHERE user_id = ? AND game_id = ?
             ORDER BY started_at DESC
             LIMIT 6;`
          )
            .bind(userId, g.id)
            .all<{
              id: number;
              started_at: string;
              ended_at: string | null;
              duration_seconds: number;
              source_device: string;
              status: string;
            }>();
          recentSessions = (sRows || []).map((s) => ({
            id: String(s.id),
            started_at: s.started_at,
            ended_at: s.ended_at,
            duration_seconds: Number(s.duration_seconds || 0),
            source_device: s.source_device || 'windows-pc',
            status: s.status || 'completed',
          }));
        } catch {
          recentSessions = [];
        }

        byName.set(g.name.trim().toLowerCase(), {
          game_name: g.name,
          total_seconds: secs,
          session_count: sessCount,
          last_played_at: g.last_played_at,
          recent_sessions: recentSessions,
        });
      }

      if (byName.size > 0 || !allowSampleFallback(env)) {
        return {
          source: 'd1',
          total_seconds: totalSeconds,
          total_sessions: totalSessions,
          tracked_games: byName.size,
          last_synced_at: latestSync,
          by_name: byName,
        };
      }
    } catch (err) {
      console.warn('[CHRONICLE_DB read fallback]', (err as Error).message);
    }
  }

  if (allowSampleFallback(env)) {
    const sample = getSampleChronicleGames();
    const byName = new Map(Object.entries(sample));
    let totalSeconds = 0;
    let totalSessions = 0;
    let latest: string | null = null;
    for (const item of byName.values()) {
      totalSeconds += item.total_seconds;
      totalSessions += item.session_count;
      if (!latest || item.last_played_at > latest) latest = item.last_played_at;
    }
    return {
      source: 'sample',
      total_seconds: totalSeconds,
      total_sessions: totalSessions,
      tracked_games: byName.size,
      last_synced_at: latest,
      by_name: byName,
    };
  }

  return {
    source: 'unavailable',
    total_seconds: 0,
    total_sessions: 0,
    tracked_games: 0,
    last_synced_at: null,
    by_name: new Map(),
  };
}

export interface ArchiveSnapshot {
  source: DataSource;
  page_count: number;
  guide_count: number;
  calendar_events: CalendarEvent[];
  by_slug: Map<
    string,
    {
      page_slug: string;
      page_title: string;
      page_summary: string;
      resource_count: number;
      guides: ArchiveGuideSummary[];
    }
  >;
}

export async function readArchiveSnapshot(
  env: Env,
  gameLinks: GameLink[]
): Promise<ArchiveSnapshot> {
  const archiveUrl = getAppUrl(env, 'archive');
  if (env.ARCHIVE_DB) {
    try {
      const { results: pages } = await env.ARCHIVE_DB.prepare(
        `SELECT id, slug, title, summary FROM pages ORDER BY sort_order ASC;`
      ).all<{ id: string; slug: string; title: string; summary: string | null }>();

      const { results: guides } = await env.ARCHIVE_DB.prepare(
        `SELECT g.id, g.page_id, g.slug, g.title, g.category, g.summary,
                (SELECT COUNT(*) FROM instruction_blocks ib WHERE ib.guide_id = g.id) as block_count
         FROM guides g
         ORDER BY g.sort_order ASC;`
      ).all<{
        id: string;
        page_id: string;
        slug: string;
        title: string;
        category: string | null;
        summary: string | null;
        block_count: number;
      }>();

      const { results: resourceCounts } = await env.ARCHIVE_DB.prepare(
        `SELECT page_id, COUNT(*) as cnt FROM resources GROUP BY page_id;`
      ).all<{ page_id: string; cnt: number }>();

      const resMap = new Map((resourceCounts || []).map((r) => [r.page_id, Number(r.cnt || 0)]));
      const guidesByPage = new Map<string, ArchiveGuideSummary[]>();
      for (const g of guides || []) {
        const list = guidesByPage.get(g.page_id) || [];
        list.push({
          id: g.id,
          slug: g.slug,
          title: g.title,
          category: g.category,
          summary: g.summary,
          block_count: Number(g.block_count || 0),
          href: archiveUrl ? `${archiveUrl}/guides/${g.slug}` : null,
        });
        guidesByPage.set(g.page_id, list);
      }

      const bySlug = new Map<
        string,
        {
          page_slug: string;
          page_title: string;
          page_summary: string;
          resource_count: number;
          guides: ArchiveGuideSummary[];
        }
      >();
      for (const p of pages || []) {
        bySlug.set(p.slug.toLowerCase(), {
          page_slug: p.slug,
          page_title: p.title,
          page_summary: p.summary || '',
          resource_count: resMap.get(p.id) || 0,
          guides: guidesByPage.get(p.id) || [],
        });
      }

      let calendarEvents: CalendarEvent[] = [];
      try {
        const { results: calRows } = await env.ARCHIVE_DB.prepare(
          `SELECT id, game_name, game_color, entry_type, title, phase_label, server_label,
                  notes, start_at, end_at, has_time, is_completed
           FROM calendar_entries
           ORDER BY start_at ASC
           LIMIT 50;`
        ).all<{
          id: string;
          game_name: string;
          game_color: string;
          entry_type: 'game_date' | 'phase' | 'event';
          title: string;
          phase_label: string | null;
          server_label: string | null;
          notes: string | null;
          start_at: number;
          end_at: number | null;
          has_time: number;
          is_completed: number;
        }>();
        calendarEvents = (calRows || []).map((c) => {
          const matched = resolveGameLink(gameLinks, c.game_name);
          return {
            id: `arch_${c.id}`,
            source: 'archive',
            event_type: c.entry_type || 'event',
            title: c.title,
            subtitle: c.game_name,
            group_label: c.game_name,
            game_slug: matched?.slug || null,
            accent: c.game_color || matched?.accent || 'amber',
            phase_label: c.phase_label,
            server_label: c.server_label,
            notes: c.notes,
            start_at: Number(c.start_at),
            end_at: c.end_at !== null && c.end_at !== undefined ? Number(c.end_at) : null,
            has_time: Boolean(c.has_time),
            is_completed: Boolean(c.is_completed),
            href: matched ? `/games/${matched.slug}` : archiveUrl ? `${archiveUrl}/calendar` : null,
            data_source: 'd1',
          };
        });
      } catch {
        calendarEvents = [];
      }

      if (bySlug.size > 0 || calendarEvents.length > 0 || !allowSampleFallback(env)) {
        return {
          source: 'd1',
          page_count: bySlug.size,
          guide_count: (guides || []).length,
          calendar_events: calendarEvents,
          by_slug: bySlug,
        };
      }
    } catch (err) {
      console.warn('[ARCHIVE_DB read fallback]', (err as Error).message);
    }
  }

  if (allowSampleFallback(env)) {
    const sampleGames = getSampleArchiveGames();
    const bySlug = new Map(Object.entries(sampleGames));
    const guideCount = Array.from(bySlug.values()).reduce((acc, p) => acc + p.guides.length, 0);
    return {
      source: 'sample',
      page_count: bySlug.size,
      guide_count: guideCount,
      calendar_events: getSampleCalendarEvents().filter((e) => e.source === 'archive'),
      by_slug: bySlug,
    };
  }

  return {
    source: 'unavailable',
    page_count: 0,
    guide_count: 0,
    calendar_events: [],
    by_slug: new Map(),
  };
}

export interface CodexSnapshot {
  source: DataSource;
  media_count: number;
  games_count: number;
  books_count: number;
  notes_count: number;
  vault_count: number;
  airing_events: CalendarEvent[];
  games_by_title: Map<string, CodexGameSummary>;
  notes: Array<{ id: string; title: string; snippet: string | null; href: string | null }>;
}

export async function readCodexSnapshot(env: Env, userId: string): Promise<CodexSnapshot> {
  const codexUrl = getAppUrl(env, 'codex');

  try {
    const [mediaCount, gamesRows, booksCount, notesRows, vaultCount] = await Promise.all([
      env.AUTH_DB.prepare('SELECT COUNT(*) as cnt FROM media WHERE user_id = ?;')
        .bind(userId)
        .first<{ cnt: number }>(),
      env.AUTH_DB.prepare(
        `SELECT id, title, platform, status, rating, hours_played, notes
         FROM games WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100;`
      )
        .bind(userId)
        .all<CodexGameSummary>(),
      env.AUTH_DB.prepare('SELECT COUNT(*) as cnt FROM books WHERE user_id = ?;')
        .bind(userId)
        .first<{ cnt: number }>(),
      env.AUTH_DB.prepare(
        `SELECT id, title, SUBSTR(COALESCE(content, ''), 1, 140) as snippet
         FROM notes WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50;`
      )
        .bind(userId)
        .all<{ id: string; title: string; snippet: string | null }>(),
      env.AUTH_DB.prepare('SELECT COUNT(*) as cnt FROM vault WHERE user_id = ?;')
        .bind(userId)
        .first<{ cnt: number }>(),
    ]);

    const gamesByTitle = new Map<string, CodexGameSummary>();
    for (const g of gamesRows.results || []) {
      gamesByTitle.set(g.title.trim().toLowerCase(), g);
    }

    let airingEvents: CalendarEvent[] = [];
    try {
      const nowSec = Math.floor(Date.now() / 1000);
      const { results: airingRows } = await env.AUTH_DB.prepare(
        `SELECT m.id, m.title, m.title_en, a.next_ep_no, a.next_ep_at
         FROM media m
         JOIN airing_cache a ON a.mal_id = m.mal_id
         WHERE m.user_id = ? AND m.status IN ('watching', 'plan', 'upcoming')
           AND a.next_ep_at IS NOT NULL AND a.next_ep_at >= ?
         ORDER BY a.next_ep_at ASC
         LIMIT 30;`
      )
        .bind(userId, nowSec - 86400)
        .all<{
          id: string;
          title: string;
          title_en: string | null;
          next_ep_no: number | null;
          next_ep_at: number;
        }>();

      airingEvents = (airingRows || []).map((row) => ({
        id: `cx_air_${row.id}`,
        source: 'codex',
        event_type: 'airing',
        title: `${row.title_en || row.title}${row.next_ep_no ? ` — Ep ${row.next_ep_no}` : ''}`,
        subtitle: 'Aether Codex Airing',
        group_label: 'Anime Airing',
        game_slug: null,
        accent: 'blue',
        phase_label: row.next_ep_no ? `Episode ${row.next_ep_no}` : null,
        server_label: 'UTC',
        notes: 'Tracked in your Aether Codex library.',
        start_at: Number(row.next_ep_at),
        end_at: null,
        has_time: true,
        is_completed: false,
        href: codexUrl,
        data_source: 'd1',
      }));
    } catch {
      airingEvents = [];
    }

    const totalReal =
      Number(mediaCount?.cnt || 0) +
      gamesByTitle.size +
      Number(booksCount?.cnt || 0) +
      (notesRows.results || []).length +
      Number(vaultCount?.cnt || 0);

    if (totalReal > 0 || !allowSampleFallback(env)) {
      return {
        source: 'd1',
        media_count: Number(mediaCount?.cnt || 0),
        games_count: gamesByTitle.size,
        books_count: Number(booksCount?.cnt || 0),
        notes_count: (notesRows.results || []).length,
        vault_count: Number(vaultCount?.cnt || 0),
        airing_events: airingEvents,
        games_by_title: gamesByTitle,
        notes: (notesRows.results || []).map((n) => ({
          id: n.id,
          title: n.title,
          snippet: n.snippet,
          href: codexUrl,
        })),
      };
    }
  } catch (err) {
    console.warn('[AUTH_DB Codex read fallback]', (err as Error).message);
  }

  if (allowSampleFallback(env)) {
    const sampleGames = getSampleCodexGames();
    const gamesByTitle = new Map<string, CodexGameSummary>();
    const notes: Array<{ id: string; title: string; snippet: string | null; href: string | null }> = [];
    for (const [k, v] of Object.entries(sampleGames)) {
      gamesByTitle.set(k, v.game_entry);
      for (const n of v.related_notes) notes.push(n);
    }
    return {
      source: 'sample',
      media_count: 142,
      games_count: gamesByTitle.size,
      books_count: 27,
      notes_count: notes.length + 15,
      vault_count: 34,
      airing_events: getSampleCalendarEvents().filter((e) => e.source === 'codex'),
      games_by_title: gamesByTitle,
      notes,
    };
  }

  return {
    source: 'unavailable',
    media_count: 0,
    games_count: 0,
    books_count: 0,
    notes_count: 0,
    vault_count: 0,
    airing_events: [],
    games_by_title: new Map(),
    notes: [],
  };
}

export function findCodexMatch(
  codex: CodexSnapshot,
  link: GameLink
): { entry: CodexGameSummary | null; notes: CodexSnapshot['notes'] } {
  const candidates = [link.codex_query, link.display_name, link.slug]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.toLowerCase());

  let entry: CodexGameSummary | null = null;
  for (const [title, item] of codex.games_by_title.entries()) {
    if (candidates.some((c) => title === c || title.includes(c) || c.includes(title))) {
      entry = item;
      break;
    }
  }

  const notes = codex.notes.filter((n) => {
    const hay = `${n.title} ${n.snippet || ''}`.toLowerCase();
    return candidates.some((c) => c.length >= 3 && hay.includes(c));
  });

  return { entry, notes };
}
