import type { CustomLink, GameLink, PinItem } from '@shared/types';
import type { Env, JwtClaims } from '../env';
import {
  getUserCustomLinks,
  getUserGameLinks,
  getUserPins,
  getUserPreferences,
} from '../services/connectors';
import { errorResponse, successResponse } from '../utils/response';
import {
  isValidAppId,
  isValidTheme,
  isValidUrl,
  isValidViewMode,
  sanitizeNullableString,
  sanitizeString,
  slugify,
  toBool,
  toSafeInt,
} from '../utils/validation';

async function readJson<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export async function handleNexusRoutes(
  request: Request,
  env: Env,
  requestId: string,
  pathname: string,
  claims: JwtClaims
): Promise<Response | null> {
  const method = request.method;
  const userId = claims.sub;

  // ── Preferences ──────────────────────────────────────────────────
  if (pathname === '/v1/preferences') {
    if (method === 'GET') {
      const { prefs } = await getUserPreferences(env, userId);
      return successResponse(prefs, requestId);
    }

    if (method === 'PUT' || method === 'PATCH') {
      const body = await readJson<Record<string, unknown>>(request);
      if (!body) {
        return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400);
      }

      const { prefs: current } = await getUserPreferences(env, userId);
      const nextTheme = body.theme_id !== undefined ? body.theme_id : current.theme_id;
      const nextView = body.default_view !== undefined ? body.default_view : current.default_view;

      if (!isValidTheme(nextTheme)) {
        return errorResponse('INVALID_INPUT', 'Unsupported theme_id.', requestId, 400);
      }
      if (!isValidViewMode(nextView)) {
        return errorResponse(
          'INVALID_INPUT',
          'default_view must be "deck" or "constellation".',
          requestId,
          400
        );
      }

      const privacyBlur =
        body.privacy_blur !== undefined ? toBool(body.privacy_blur) : current.privacy_blur;
      const showLocalProbes =
        body.show_local_probes !== undefined
          ? toBool(body.show_local_probes)
          : current.show_local_probes;
      const nowSec = Math.floor(Date.now() / 1000);

      await env.NEXUS_DB.prepare(
        `INSERT INTO user_preferences (user_id, theme_id, default_view, privacy_blur, show_local_probes, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           theme_id = excluded.theme_id,
           default_view = excluded.default_view,
           privacy_blur = excluded.privacy_blur,
           show_local_probes = excluded.show_local_probes,
           updated_at = excluded.updated_at;`
      )
        .bind(userId, nextTheme, nextView, privacyBlur ? 1 : 0, showLocalProbes ? 1 : 0, nowSec)
        .run();

      return successResponse(
        {
          user_id: userId,
          theme_id: nextTheme,
          default_view: nextView,
          privacy_blur: privacyBlur,
          show_local_probes: showLocalProbes,
          updated_at: nowSec,
        },
        requestId
      );
    }
  }

  // ── Pinned Items ─────────────────────────────────────────────────
  if (pathname === '/v1/pins' && method === 'GET') {
    const { pins } = await getUserPins(env, userId);
    return successResponse(pins, requestId);
  }

  if (pathname === '/v1/pins' && method === 'POST') {
    const body = await readJson<Record<string, unknown>>(request);
    if (!body) {
      return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400);
    }

    const title = sanitizeString(body.title, 80);
    const subtitle = sanitizeNullableString(body.subtitle, 140);
    const href = sanitizeString(body.href, 500);
    const appId = body.app_id !== undefined ? body.app_id : 'nexus';
    const icon = sanitizeString(body.icon, 40) || 'bookmark';

    if (!title) {
      return errorResponse('INVALID_INPUT', 'Pin title is required.', requestId, 400);
    }
    if (!isValidUrl(href)) {
      return errorResponse(
        'INVALID_INPUT',
        'Pin href must be a relative path or http(s) URL.',
        requestId,
        400
      );
    }
    if (!isValidAppId(appId)) {
      return errorResponse('INVALID_INPUT', 'Invalid app_id.', requestId, 400);
    }

    const maxRow = await env.NEXUS_DB.prepare(
      'SELECT COALESCE(MAX(sort_order), 0) as max_order FROM pinned_items WHERE user_id = ?;'
    )
      .bind(userId)
      .first<{ max_order: number }>();
    const sortOrder =
      body.sort_order !== undefined
        ? toSafeInt(body.sort_order, 0)
        : Number(maxRow?.max_order || 0) + 1;

    const id = `pin_${crypto.randomUUID().slice(0, 12)}`;
    const nowSec = Math.floor(Date.now() / 1000);

    await env.NEXUS_DB.prepare(
      `INSERT INTO pinned_items (id, user_id, title, subtitle, app_id, href, icon, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`
    )
      .bind(id, userId, title, subtitle, appId, href, icon, sortOrder, nowSec)
      .run();

    const created: PinItem = {
      id,
      user_id: userId,
      title,
      subtitle,
      app_id: appId,
      href,
      icon,
      sort_order: sortOrder,
      created_at: nowSec,
    };
    return successResponse(created, requestId, 201);
  }

  if ((pathname === '/v1/pins/reorder' && (method === 'POST' || method === 'PUT'))) {
    const body = await readJson<{ ordered_ids?: unknown }>(request);
    const orderedIds = Array.isArray(body?.ordered_ids)
      ? body.ordered_ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];

    if (!orderedIds.length) {
      return errorResponse('INVALID_INPUT', 'ordered_ids array is required.', requestId, 400);
    }

    const stmts = orderedIds.map((id, idx) =>
      env.NEXUS_DB.prepare(
        'UPDATE pinned_items SET sort_order = ? WHERE id = ? AND user_id = ?;'
      ).bind(idx + 1, id, userId)
    );
    await env.NEXUS_DB.batch(stmts);

    const { pins } = await getUserPins(env, userId);
    return successResponse(pins, requestId);
  }

  const pinDeleteMatch = pathname.match(/^\/v1\/pins\/([a-zA-Z0-9_-]+)$/);
  if (pinDeleteMatch && method === 'DELETE') {
    const pinId = pinDeleteMatch[1];
    await env.NEXUS_DB.prepare('DELETE FROM pinned_items WHERE id = ? AND user_id = ?;')
      .bind(pinId, userId)
      .run();
    return successResponse({ deleted: true, id: pinId }, requestId);
  }

  // ── Custom Links / Satellites ────────────────────────────────────
  if (pathname === '/v1/links' && method === 'GET') {
    const { links } = await getUserCustomLinks(env, userId);
    return successResponse(links, requestId);
  }

  if (pathname === '/v1/links' && method === 'POST') {
    const body = await readJson<Record<string, unknown>>(request);
    if (!body) {
      return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400);
    }

    const name = sanitizeString(body.name, 80);
    const url = sanitizeString(body.url, 500);
    const description = sanitizeNullableString(body.description, 240);
    const category = sanitizeString(body.category, 40) || 'Satellite';
    const accent = sanitizeString(body.accent, 24) || 'cyan';
    const icon = sanitizeString(body.icon, 40) || 'globe';
    const statusUrl = sanitizeNullableString(body.status_url, 500);

    if (!name) {
      return errorResponse('INVALID_INPUT', 'Link name is required.', requestId, 400);
    }
    if (!isValidUrl(url)) {
      return errorResponse('INVALID_INPUT', 'Valid http(s) URL is required.', requestId, 400);
    }
    if (statusUrl && !isValidUrl(statusUrl)) {
      return errorResponse('INVALID_INPUT', 'status_url must be a valid http(s) URL.', requestId, 400);
    }

    const maxRow = await env.NEXUS_DB.prepare(
      'SELECT COALESCE(MAX(sort_order), 0) as max_order FROM custom_links WHERE user_id = ?;'
    )
      .bind(userId)
      .first<{ max_order: number }>();
    const sortOrder =
      body.sort_order !== undefined
        ? toSafeInt(body.sort_order, 0)
        : Number(maxRow?.max_order || 0) + 1;

    const id = `lnk_${crypto.randomUUID().slice(0, 12)}`;
    const nowSec = Math.floor(Date.now() / 1000);

    await env.NEXUS_DB.prepare(
      `INSERT INTO custom_links (id, user_id, name, url, description, category, accent, icon, status_url, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`
    )
      .bind(id, userId, name, url, description, category, accent, icon, statusUrl, sortOrder, nowSec)
      .run();

    const created: CustomLink = {
      id,
      user_id: userId,
      name,
      url,
      description,
      category,
      accent,
      icon,
      status_url: statusUrl,
      sort_order: sortOrder,
      created_at: nowSec,
    };
    return successResponse(created, requestId, 201);
  }

  const linkMatch = pathname.match(/^\/v1\/links\/([a-zA-Z0-9_-]+)$/);
  if (linkMatch) {
    const linkId = linkMatch[1];

    if (method === 'PATCH' || method === 'PUT') {
      const body = await readJson<Record<string, unknown>>(request);
      if (!body) {
        return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400);
      }

      const existing = await env.NEXUS_DB.prepare(
        `SELECT id, user_id, name, url, description, category, accent, icon, status_url, sort_order, created_at
         FROM custom_links WHERE id = ? AND user_id = ?;`
      )
        .bind(linkId, userId)
        .first<CustomLink>();

      if (!existing) {
        return errorResponse('NOT_FOUND', 'Custom link not found.', requestId, 404);
      }

      const name = body.name !== undefined ? sanitizeString(body.name, 80) : existing.name;
      const url = body.url !== undefined ? sanitizeString(body.url, 500) : existing.url;
      const description =
        body.description !== undefined
          ? sanitizeNullableString(body.description, 240)
          : existing.description;
      const category =
        body.category !== undefined ? sanitizeString(body.category, 40) || 'Satellite' : existing.category;
      const accent =
        body.accent !== undefined ? sanitizeString(body.accent, 24) || 'cyan' : existing.accent;
      const icon = body.icon !== undefined ? sanitizeString(body.icon, 40) || 'globe' : existing.icon;
      const statusUrl =
        body.status_url !== undefined
          ? sanitizeNullableString(body.status_url, 500)
          : existing.status_url;
      const sortOrder =
        body.sort_order !== undefined
          ? toSafeInt(body.sort_order, existing.sort_order)
          : existing.sort_order;

      if (!name) return errorResponse('INVALID_INPUT', 'Link name is required.', requestId, 400);
      if (!isValidUrl(url)) {
        return errorResponse('INVALID_INPUT', 'Valid http(s) URL is required.', requestId, 400);
      }
      if (statusUrl && !isValidUrl(statusUrl)) {
        return errorResponse(
          'INVALID_INPUT',
          'status_url must be a valid http(s) URL.',
          requestId,
          400
        );
      }

      await env.NEXUS_DB.prepare(
        `UPDATE custom_links
         SET name = ?, url = ?, description = ?, category = ?, accent = ?, icon = ?, status_url = ?, sort_order = ?
         WHERE id = ? AND user_id = ?;`
      )
        .bind(name, url, description, category, accent, icon, statusUrl, sortOrder, linkId, userId)
        .run();

      const updated: CustomLink = {
        ...existing,
        name,
        url,
        description,
        category,
        accent,
        icon,
        status_url: statusUrl,
        sort_order: sortOrder,
      };
      return successResponse(updated, requestId);
    }

    if (method === 'DELETE') {
      await env.NEXUS_DB.prepare('DELETE FROM custom_links WHERE id = ? AND user_id = ?;')
        .bind(linkId, userId)
        .run();
      return successResponse({ deleted: true, id: linkId }, requestId);
    }
  }

  // ── Game Alias Links ─────────────────────────────────────────────
  if (pathname === '/v1/game-links' && method === 'GET') {
    const { links } = await getUserGameLinks(env, userId);
    return successResponse(links, requestId);
  }

  if (pathname === '/v1/game-links' && method === 'POST') {
    const body = await readJson<Record<string, unknown>>(request);
    if (!body) {
      return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400);
    }

    const displayName = sanitizeString(body.display_name, 100);
    const rawSlug = sanitizeString(body.slug, 80) || displayName;
    const slug = slugify(rawSlug);
    const trackerGameId = sanitizeNullableString(body.tracker_game_id, 80);
    const chronicleGameName = sanitizeNullableString(body.chronicle_game_name, 120);
    const archiveSectionSlug = sanitizeNullableString(body.archive_section_slug, 100);
    const codexQuery = sanitizeNullableString(body.codex_query, 100);
    const mapUrl = sanitizeNullableString(body.map_url, 500);
    const accent = sanitizeString(body.accent, 24) || 'cyan';

    if (!displayName || !slug) {
      return errorResponse('INVALID_INPUT', 'display_name and slug are required.', requestId, 400);
    }
    if (mapUrl && !isValidUrl(mapUrl)) {
      return errorResponse('INVALID_INPUT', 'map_url must be a valid http(s) URL.', requestId, 400);
    }

    const existing = await env.NEXUS_DB.prepare(
      'SELECT id FROM game_links WHERE user_id = ? AND slug = ?;'
    )
      .bind(userId, slug)
      .first<{ id: string }>();
    if (existing) {
      return errorResponse('DUPLICATE_SLUG', `Game link "${slug}" already exists.`, requestId, 409);
    }

    const maxRow = await env.NEXUS_DB.prepare(
      'SELECT COALESCE(MAX(sort_order), 0) as max_order FROM game_links WHERE user_id = ?;'
    )
      .bind(userId)
      .first<{ max_order: number }>();
    const sortOrder =
      body.sort_order !== undefined
        ? toSafeInt(body.sort_order, 0)
        : Number(maxRow?.max_order || 0) + 1;

    const id = `gl_${crypto.randomUUID().slice(0, 12)}`;
    await env.NEXUS_DB.prepare(
      `INSERT INTO game_links (
         id, user_id, slug, display_name, tracker_game_id, chronicle_game_name,
         archive_section_slug, codex_query, map_url, accent, sort_order
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`
    )
      .bind(
        id,
        userId,
        slug,
        displayName,
        trackerGameId,
        chronicleGameName,
        archiveSectionSlug,
        codexQuery,
        mapUrl,
        accent,
        sortOrder
      )
      .run();

    const created: GameLink = {
      id,
      user_id: userId,
      slug,
      display_name: displayName,
      tracker_game_id: trackerGameId,
      chronicle_game_name: chronicleGameName,
      archive_section_slug: archiveSectionSlug,
      codex_query: codexQuery,
      map_url: mapUrl,
      accent,
      sort_order: sortOrder,
    };
    return successResponse(created, requestId, 201);
  }

  const gameLinkMatch = pathname.match(/^\/v1\/game-links\/([a-zA-Z0-9_-]+)$/);
  if (gameLinkMatch) {
    const id = gameLinkMatch[1];

    if (method === 'PATCH' || method === 'PUT') {
      const body = await readJson<Record<string, unknown>>(request);
      if (!body) {
        return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400);
      }

      const existing = await env.NEXUS_DB.prepare(
        `SELECT id, user_id, slug, display_name, tracker_game_id, chronicle_game_name,
                archive_section_slug, codex_query, map_url, accent, sort_order
         FROM game_links WHERE id = ? AND user_id = ?;`
      )
        .bind(id, userId)
        .first<GameLink>();

      if (!existing) {
        return errorResponse('NOT_FOUND', 'Game link not found.', requestId, 404);
      }

      const displayName =
        body.display_name !== undefined
          ? sanitizeString(body.display_name, 100)
          : existing.display_name;
      const slug =
        body.slug !== undefined ? slugify(sanitizeString(body.slug, 80)) : existing.slug;
      const trackerGameId =
        body.tracker_game_id !== undefined
          ? sanitizeNullableString(body.tracker_game_id, 80)
          : existing.tracker_game_id;
      const chronicleGameName =
        body.chronicle_game_name !== undefined
          ? sanitizeNullableString(body.chronicle_game_name, 120)
          : existing.chronicle_game_name;
      const archiveSectionSlug =
        body.archive_section_slug !== undefined
          ? sanitizeNullableString(body.archive_section_slug, 100)
          : existing.archive_section_slug;
      const codexQuery =
        body.codex_query !== undefined
          ? sanitizeNullableString(body.codex_query, 100)
          : existing.codex_query;
      const mapUrl =
        body.map_url !== undefined ? sanitizeNullableString(body.map_url, 500) : existing.map_url;
      const accent =
        body.accent !== undefined ? sanitizeString(body.accent, 24) || 'cyan' : existing.accent;
      const sortOrder =
        body.sort_order !== undefined
          ? toSafeInt(body.sort_order, existing.sort_order)
          : existing.sort_order;

      if (!displayName || !slug) {
        return errorResponse('INVALID_INPUT', 'display_name and slug are required.', requestId, 400);
      }
      if (mapUrl && !isValidUrl(mapUrl)) {
        return errorResponse('INVALID_INPUT', 'map_url must be a valid http(s) URL.', requestId, 400);
      }

      await env.NEXUS_DB.prepare(
        `UPDATE game_links
         SET slug = ?, display_name = ?, tracker_game_id = ?, chronicle_game_name = ?,
             archive_section_slug = ?, codex_query = ?, map_url = ?, accent = ?, sort_order = ?
         WHERE id = ? AND user_id = ?;`
      )
        .bind(
          slug,
          displayName,
          trackerGameId,
          chronicleGameName,
          archiveSectionSlug,
          codexQuery,
          mapUrl,
          accent,
          sortOrder,
          id,
          userId
        )
        .run();

      const updated: GameLink = {
        ...existing,
        slug,
        display_name: displayName,
        tracker_game_id: trackerGameId,
        chronicle_game_name: chronicleGameName,
        archive_section_slug: archiveSectionSlug,
        codex_query: codexQuery,
        map_url: mapUrl,
        accent,
        sort_order: sortOrder,
      };
      return successResponse(updated, requestId);
    }

    if (method === 'DELETE') {
      await env.NEXUS_DB.prepare('DELETE FROM game_links WHERE id = ? AND user_id = ?;')
        .bind(id, userId)
        .run();
      return successResponse({ deleted: true, id }, requestId);
    }
  }

  return null;
}
