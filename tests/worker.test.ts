import { describe, expect, it } from 'vitest';
import type { GameLink, SearchResponse, GameDossier, OverviewPayload, EcosystemManifest } from '@shared/types';
import worker from '../worker/index';
import type { Env, JwtClaims } from '../worker/env';
import { checkTrackerAccess } from '../worker/services/access';
import { resolveGameLink } from '../worker/services/connectors';
import { hashPassword, hashToken, signJWT, verifyJWT, verifyPassword } from '../worker/services/jwt';

/** Minimal mock D1Database that simulates unmigrated / failing tables or returns canned data. */
function makeFailingD1(message = 'no such table'): D1Database {
  const stmt = {
    bind: () => stmt,
    first: async () => {
      throw new Error(message);
    },
    all: async () => {
      throw new Error(message);
    },
    run: async () => {
      throw new Error(message);
    },
    raw: async () => {
      throw new Error(message);
    },
  };
  return {
    prepare: () => stmt,
    batch: async () => {
      throw new Error(message);
    },
    exec: async () => {
      throw new Error(message);
    },
    withSession: () => {
      throw new Error('not implemented');
    },
    dump: async () => new ArrayBuffer(0),
  } as unknown as D1Database;
}

/** In-memory minimal mock D1Database tailored to Aether Nexus route tests. */
function makeMockNexusD1(): D1Database {
  const prefs = new Map<string, Record<string, unknown>>();
  const pins: Array<Record<string, unknown>> = [
    {
      id: 'pin_1',
      user_id: 'usr_owner',
      title: 'Endfield Dossier',
      subtitle: 'Guides & pulls',
      app_id: 'nexus',
      href: '/games/endfield',
      icon: 'crosshair',
      sort_order: 1,
      created_at: 1700000000,
    },
  ];
  const links: Array<Record<string, unknown>> = [
    {
      id: 'lnk_1',
      user_id: 'usr_owner',
      name: 'SP Map',
      url: 'https://spmap.example.com',
      description: 'Silver Palace district map',
      category: 'Map',
      accent: 'cyan',
      icon: 'map',
      status_url: null,
      sort_order: 1,
      created_at: 1700000000,
    },
  ];
  const gameLinks: Array<Record<string, unknown>> = [
    {
      id: 'gl_1',
      user_id: 'usr_owner',
      slug: 'endfield',
      display_name: 'Arknights: Endfield',
      tracker_game_id: 'endfield',
      chronicle_game_name: 'Arknights: Endfield',
      archive_section_slug: 'arknights-endfield',
      codex_query: 'Endfield',
      map_url: null,
      accent: 'amber',
      sort_order: 1,
    },
    {
      id: 'gl_2',
      user_id: 'usr_owner',
      slug: 'silver-palace',
      display_name: 'Silver Palace',
      tracker_game_id: 'silver_palace',
      chronicle_game_name: 'Silver Palace',
      archive_section_slug: 'silver-palace',
      codex_query: 'Silver Palace',
      map_url: 'https://spmap.example.com',
      accent: 'cyan',
      sort_order: 2,
    },
  ];

  const makeStmt = (sql: string, params: unknown[] = []) => ({
    bind: (...next: unknown[]) => makeStmt(sql, next),
    first: async <T,>(): Promise<T | null> => {
      if (sql.includes('FROM user_preferences')) {
        return (prefs.get(String(params[0])) as T) || null;
      }
      if (sql.includes('MAX(sort_order)')) {
        return { max_order: 1 } as T;
      }
      if (sql.includes('COUNT(*) as cnt FROM game_links')) {
        return { cnt: gameLinks.filter((g) => g.user_id === params[0]).length } as T;
      }
      if (sql.includes('FROM custom_links WHERE id = ?')) {
        return (links.find((l) => l.id === params[0] && l.user_id === params[1]) as T) || null;
      }
      if (sql.includes('FROM game_links WHERE user_id = ? AND slug = ?')) {
        return (
          (gameLinks.find((g) => g.user_id === params[0] && g.slug === params[1]) as T) || null
        );
      }
      return null;
    },
    all: async <T,>(): Promise<{ results: T[] }> => {
      if (sql.includes('FROM pinned_items')) {
        return { results: pins.filter((p) => p.user_id === params[0]) as T[] };
      }
      if (sql.includes('FROM custom_links')) {
        return { results: links.filter((l) => l.user_id === params[0]) as T[] };
      }
      if (sql.includes('FROM game_links')) {
        return { results: gameLinks.filter((g) => g.user_id === params[0]) as T[] };
      }
      return { results: [] };
    },
    run: async () => {
      if (sql.includes('INSERT INTO user_preferences')) {
        prefs.set(String(params[0]), {
          user_id: params[0],
          theme_id: params[1],
          default_view: params[2],
          privacy_blur: params[3],
          show_local_probes: params[4],
          updated_at: params[5],
        });
      } else if (sql.includes('INSERT INTO pinned_items')) {
        pins.push({
          id: params[0],
          user_id: params[1],
          title: params[2],
          subtitle: params[3],
          app_id: params[4],
          href: params[5],
          icon: params[6],
          sort_order: params[7],
          created_at: params[8],
        });
      } else if (sql.includes('DELETE FROM pinned_items')) {
        const idx = pins.findIndex((p) => p.id === params[0] && p.user_id === params[1]);
        if (idx >= 0) pins.splice(idx, 1);
      }
      return { success: true, meta: {} };
    },
  });

  return {
    prepare: (sql: string) => makeStmt(sql),
    batch: async (stmts: Array<{ run: () => Promise<unknown> }>) => {
      for (const s of stmts) await s.run();
      return [];
    },
    exec: async () => ({ count: 0, duration: 0 }),
    dump: async () => new ArrayBuffer(0),
  } as unknown as D1Database;
}

function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    NEXUS_DB: makeMockNexusD1(),
    AUTH_DB: makeFailingD1('no such table: media'),
    ARCHIVE_DB: makeFailingD1('no such table: pages'),
    CHRONICLE_DB: makeFailingD1('no such table: chronicle_games'),
    TRACKER_DB: makeFailingD1('no such table: pulls'),
    JWT_SECRET: 'unit-test-secret-key-123456',
    ENVIRONMENT: 'development',
    AETHER_CODEX_URL: 'https://aether-codex.example.com',
    AETHER_TRACKER_URL: 'http://aethertracker.com',
    OWNER_EMAIL: '',
    ...overrides,
  };
}

describe('JWT & password crypto helpers', () => {
  it('signs and verifies valid HS256 JWT tokens', async () => {
    const token = await signJWT({ sub: 'usr_123', email: 'pilot@aether.local', name: 'Pilot' }, 'secret-a', 600);
    const claims = await verifyJWT(token, 'secret-a');
    expect(claims).not.toBeNull();
    expect(claims?.sub).toBe('usr_123');
    expect(claims?.email).toBe('pilot@aether.local');
  });

  it('rejects JWT signed with wrong secret or expired tokens', async () => {
    const token = await signJWT({ sub: 'usr_123' }, 'secret-a', 600);
    expect(await verifyJWT(token, 'secret-b')).toBeNull();

    const expired = await signJWT({ sub: 'usr_123' }, 'secret-a', -10);
    expect(await verifyJWT(expired, 'secret-a')).toBeNull();
  });

  it('hashes and verifies PBKDF2 passwords and SHA-256 refresh tokens', async () => {
    const stored = await hashPassword('orbital-signal-9');
    expect(await verifyPassword('orbital-signal-9', stored)).toBe(true);
    expect(await verifyPassword('wrong-password', stored)).toBe(false);

    const t1 = await hashToken('tok-abc');
    const t2 = await hashToken('tok-abc');
    expect(t1).toBe(t2);
    expect(t1).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe('Tracker owner-gating policy', () => {
  const ownerClaims: JwtClaims = { sub: 'usr_owner', email: 'owner@aether.app' };
  const guestClaims: JwtClaims = { sub: 'usr_guest', email: 'guest@aether.app' };

  it('allows only matching OWNER_EMAIL when set', () => {
    const env = makeEnv({ OWNER_EMAIL: 'Owner@Aether.app', ENVIRONMENT: 'production' });
    expect(checkTrackerAccess(ownerClaims, env).allowed).toBe(true);
    expect(checkTrackerAccess(guestClaims, env).allowed).toBe(false);
    expect(checkTrackerAccess(guestClaims, env).restricted).toBe(true);
  });

  it('fails closed in production when OWNER_EMAIL is unset', () => {
    const env = makeEnv({ OWNER_EMAIL: '', ENVIRONMENT: 'production' });
    const res = checkTrackerAccess(ownerClaims, env);
    expect(res.allowed).toBe(false);
    expect(res.restricted).toBe(true);
  });

  it('allows authenticated local user in development when OWNER_EMAIL is unset', () => {
    const env = makeEnv({ OWNER_EMAIL: '', ENVIRONMENT: 'development' });
    expect(checkTrackerAccess(guestClaims, env).allowed).toBe(true);
  });
});

describe('Cross-app game alias resolution', () => {
  const links: GameLink[] = [
    {
      id: 'gl_1',
      user_id: 'u1',
      slug: 'silver-palace',
      display_name: 'Silver Palace',
      tracker_game_id: 'silver_palace',
      chronicle_game_name: 'Silver Palace',
      archive_section_slug: 'silver-palace',
      codex_query: 'Silver Palace',
      map_url: 'https://spmap.example.com',
      accent: 'cyan',
      sort_order: 1,
    },
    {
      id: 'gl_2',
      user_id: 'u1',
      slug: 'endfield',
      display_name: 'Arknights: Endfield',
      tracker_game_id: 'endfield',
      chronicle_game_name: 'Arknights: Endfield',
      archive_section_slug: 'arknights-endfield',
      codex_query: 'Endfield',
      map_url: null,
      accent: 'amber',
      sort_order: 2,
    },
  ];

  it('resolves exact slug, underscore tracker ID, archive slug, and display name', () => {
    expect(resolveGameLink(links, 'silver-palace')?.slug).toBe('silver-palace');
    expect(resolveGameLink(links, 'silver_palace')?.slug).toBe('silver-palace');
    expect(resolveGameLink(links, 'Silver Palace')?.slug).toBe('silver-palace');
    expect(resolveGameLink(links, 'arknights-endfield')?.slug).toBe('endfield');
    expect(resolveGameLink(links, 'missing-game')).toBeNull();
  });
});

describe('Worker HTTP API integration (graceful degradation, auth, search)', () => {
  it('serves /v1/health and /v1/ecosystem publicly', async () => {
    const env = makeEnv();
    const healthRes = await worker.fetch(new Request('https://nexus.test/v1/health'), env);
    expect(healthRes.status).toBe(200);
    const healthBody = (await healthRes.json()) as { success: boolean; data: { service: string } };
    expect(healthBody.success).toBe(true);
    expect(healthBody.data.service).toBe('aether-nexus');

    const ecoRes = await worker.fetch(new Request('https://nexus.test/v1/ecosystem'), env);
    expect(ecoRes.status).toBe(200);
    const ecoBody = (await ecoRes.json()) as { success: boolean; data: EcosystemManifest };
    expect(ecoBody.data.apps.length).toBeGreaterThanOrEqual(5);
    expect(ecoBody.data.embed.manifest_url).toBe('https://nexus.test/v1/ecosystem');
  });

  it('blocks protected endpoints without a valid JWT', async () => {
    const env = makeEnv();
    const res = await worker.fetch(new Request('https://nexus.test/v1/overview'), env);
    expect(res.status).toBe(401);
  });

  it('degrades gracefully with sample metadata in dev and unavailable in prod', async () => {
    const devEnv = makeEnv({ ENVIRONMENT: 'development' });
    const devToken = await signJWT({ sub: 'usr_owner', email: 'owner@aether.app' }, devEnv.JWT_SECRET);

    const devRes = await worker.fetch(
      new Request('https://nexus.test/v1/overview', {
        headers: { Authorization: `Bearer ${devToken}` },
      }),
      devEnv
    );
    expect(devRes.status).toBe(200);
    const devBody = (await devRes.json()) as { success: boolean; data: OverviewPayload };
    expect(devBody.success).toBe(true);
    expect(devBody.data.sources.archive).toBe('sample');
    expect(devBody.data.sources.tracker).toBe('sample');
    expect(devBody.data.stats.total_pulls).toBeGreaterThan(0);

    const prodEnv = makeEnv({ ENVIRONMENT: 'production', OWNER_EMAIL: 'owner@aether.app' });
    const guestToken = await signJWT({ sub: 'usr_guest', email: 'guest@aether.app' }, prodEnv.JWT_SECRET);
    const prodRes = await worker.fetch(
      new Request('https://nexus.test/v1/overview', {
        headers: { Authorization: `Bearer ${guestToken}` },
      }),
      prodEnv
    );
    expect(prodRes.status).toBe(200);
    const prodBody = (await prodRes.json()) as { success: boolean; data: OverviewPayload };
    expect(prodBody.data.sources.archive).toBe('unavailable');
    expect(prodBody.data.stats.tracker_restricted).toBe(true);
    expect(prodBody.data.stats.total_pulls).toBeNull();
  });

  it('merges search results across apps and hides tracker pulls for non-owners', async () => {
    const env = makeEnv({ ENVIRONMENT: 'development', OWNER_EMAIL: 'owner@aether.app' });
    const ownerToken = await signJWT({ sub: 'usr_owner', email: 'owner@aether.app' }, env.JWT_SECRET);
    const guestToken = await signJWT({ sub: 'usr_guest', email: 'guest@aether.app' }, env.JWT_SECRET);

    const ownerRes = await worker.fetch(
      new Request('https://nexus.test/v1/search?q=endfield', {
        headers: { Authorization: `Bearer ${ownerToken}` },
      }),
      env
    );
    expect(ownerRes.status).toBe(200);
    const ownerBody = (await ownerRes.json()) as { data: SearchResponse };
    expect(ownerBody.data.groups.games.length).toBeGreaterThan(0);
    expect(ownerBody.data.groups.archive.length).toBeGreaterThan(0);
    expect(ownerBody.data.groups.tracker.length).toBeGreaterThan(0);
    expect(ownerBody.data.tracker_restricted).toBe(false);

    const guestRes = await worker.fetch(
      new Request('https://nexus.test/v1/search?q=endfield', {
        headers: { Authorization: `Bearer ${guestToken}` },
      }),
      env
    );
    const guestBody = (await guestRes.json()) as { data: SearchResponse };
    expect(guestBody.data.tracker_restricted).toBe(true);
    expect(guestBody.data.groups.tracker.length).toBe(0);
  });

  it('resolves game dossiers by alias and validates preferences PUT', async () => {
    const env = makeEnv();
    const token = await signJWT({ sub: 'usr_owner', email: 'owner@aether.app' }, env.JWT_SECRET);

    const dossierRes = await worker.fetch(
      new Request('https://nexus.test/v1/games/silver_palace', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env
    );
    expect(dossierRes.status).toBe(200);
    const dossierBody = (await dossierRes.json()) as { data: GameDossier };
    expect(dossierBody.data.link.slug).toBe('silver-palace');
    expect(dossierBody.data.satellites.length).toBeGreaterThan(0);

    const badPrefRes = await worker.fetch(
      new Request('https://nexus.test/v1/preferences', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ theme_id: 'nonexistent-theme' }),
      }),
      env
    );
    expect(badPrefRes.status).toBe(400);

    const goodPrefRes = await worker.fetch(
      new Request('https://nexus.test/v1/preferences', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ theme_id: 'arctic-frost', default_view: 'constellation', privacy_blur: true }),
      }),
      env
    );
    expect(goodPrefRes.status).toBe(200);
    const prefBody = (await goodPrefRes.json()) as {
      data: { theme_id: string; default_view: string; privacy_blur: boolean };
    };
    expect(prefBody.data.theme_id).toBe('arctic-frost');
    expect(prefBody.data.default_view).toBe('constellation');
    expect(prefBody.data.privacy_blur).toBe(true);
  });
});
