import type {
  ApiResponse,
  AuthSession,
  AuthUser,
  CalendarResponse,
  CreateCustomLinkInput,
  CreateGameLinkInput,
  CreatePinInput,
  CustomLink,
  EcosystemManifest,
  EcosystemStatusPayload,
  GameDossier,
  GameLink,
  GameListResponse,
  OverviewPayload,
  PinItem,
  RefreshResponse,
  ReorderPinsInput,
  SearchResponse,
  UpdateCustomLinkInput,
  UpdateGameLinkInput,
  UpdatePreferencesInput,
  UserPreferences,
} from '@shared/types';

export const ACCESS_TOKEN_KEY = 'aether_nexus_access_token';
export const REFRESH_TOKEN_KEY = 'aether_nexus_refresh_token';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;

  constructor(message: string, status: number, code = 'API_ERROR', requestId?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

type UnauthorizedListener = () => void;

const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  for (const listener of unauthorizedListeners) {
    listener();
  }
}

export function getAccessToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setTokens(accessToken: string, refreshToken?: string | null): void {
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken !== undefined) {
      if (refreshToken) {
        window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      } else {
        window.localStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function clearTokens(): void {
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage errors.
  }
}

let inflightRefresh: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;

    try {
      const response = await fetch('/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (!response.ok) {
        clearTokens();
        return null;
      }

      const payload = (await response.json()) as ApiResponse<RefreshResponse>;
      if (!payload.success || !payload.data?.access_token) {
        clearTokens();
        return null;
      }

      setTokens(payload.data.access_token);
      return payload.data.access_token;
    } catch {
      return null;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

interface RequestOptions extends RequestInit {
  auth?: boolean;
  skipRefresh?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, skipRefresh = false, headers: customHeaders, ...rest } = options;

  const makeHeaders = (token: string | null): Headers => {
    const headers = new Headers(customHeaders);
    if (!headers.has('Content-Type') && rest.body && typeof rest.body === 'string') {
      headers.set('Content-Type', 'application/json');
    }
    if (auth && token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  };

  let token = auth ? getAccessToken() : null;
  let response: Response;

  try {
    response = await fetch(path, {
      ...rest,
      headers: makeHeaders(token),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error';
    throw new ApiClientError(`Unable to reach server: ${message}`, 0, 'NETWORK_ERROR');
  }

  // Single-flight silent refresh on 401
  if (response.status === 401 && auth && !skipRefresh) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      token = nextToken;
      response = await fetch(path, {
        ...rest,
        headers: makeHeaders(token),
      });
    } else {
      clearTokens();
      notifyUnauthorized();
    }
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const rawBody: unknown = isJson ? await response.json() : null;

  const isEnvelope = (value: unknown): value is ApiResponse<T> =>
    typeof value === 'object' && value !== null && 'success' in value && typeof (value as { success: unknown }).success === 'boolean';

  if (!response.ok) {
    if (isEnvelope(rawBody) && rawBody.success === false) {
      throw new ApiClientError(
        rawBody.error?.message || `Request failed (${response.status})`,
        response.status,
        rawBody.error?.code || 'API_ERROR',
        rawBody.request_id,
      );
    }
    throw new ApiClientError(
      `Request failed with status ${response.status}`,
      response.status,
      'HTTP_ERROR',
    );
  }

  if (isEnvelope(rawBody)) {
    if (rawBody.success === true) {
      return rawBody.data;
    }
    throw new ApiClientError(
      rawBody.error?.message || 'Unexpected error response',
      response.status,
      rawBody.error?.code || 'API_ERROR',
      rawBody.request_id,
    );
  }

  return rawBody as T;
}

export const api = {
  // Public
  health: () => apiRequest<{ ok: boolean; service: string; time?: number }>('/v1/health', { auth: false }),
  getEcosystem: () => apiRequest<EcosystemManifest>('/v1/ecosystem', { auth: false }),

  // Auth
  login: (email: string, password: string) =>
    apiRequest<AuthSession>('/v1/auth/login', {
      method: 'POST',
      auth: false,
      skipRefresh: true,
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, password: string, name?: string) =>
    apiRequest<AuthSession>('/v1/auth/register', {
      method: 'POST',
      auth: false,
      skipRefresh: true,
      body: JSON.stringify({ email, password, name: name?.trim() || undefined }),
    }),
  refresh: (refreshToken: string) =>
    apiRequest<RefreshResponse>('/v1/auth/refresh', {
      method: 'POST',
      auth: false,
      skipRefresh: true,
      body: JSON.stringify({ refresh_token: refreshToken }),
    }),
  logout: (refreshToken?: string | null) =>
    apiRequest<{ ok?: boolean }>('/v1/auth/logout', {
      method: 'POST',
      auth: true,
      skipRefresh: true,
      body: JSON.stringify({ refresh_token: refreshToken ?? undefined }),
    }),
  me: async (): Promise<AuthUser> => {
    const data = await apiRequest<AuthUser | { user: AuthUser }>('/v1/auth/me');
    return 'user' in data ? data.user : data;
  },

  // Hub telemetry
  getOverview: () => apiRequest<OverviewPayload>('/v1/overview'),
  search: (query: string, signal?: AbortSignal) =>
    apiRequest<SearchResponse>(`/v1/search?q=${encodeURIComponent(query)}`, { signal }),
  getCalendar: () => apiRequest<CalendarResponse>('/v1/calendar'),
  getGames: () => apiRequest<GameListResponse>('/v1/games'),
  getGameDossier: (slug: string) => apiRequest<GameDossier>(`/v1/games/${encodeURIComponent(slug)}`),
  getEcosystemStatus: () => apiRequest<EcosystemStatusPayload>('/v1/ecosystem/status'),

  // Preferences
  getPreferences: () => apiRequest<UserPreferences>('/v1/preferences'),
  updatePreferences: (input: UpdatePreferencesInput) =>
    apiRequest<UserPreferences>('/v1/preferences', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  // Pins
  getPins: async (): Promise<PinItem[]> => {
    const data = await apiRequest<PinItem[] | { pins: PinItem[] }>('/v1/pins');
    return Array.isArray(data) ? data : data.pins ?? [];
  },
  createPin: async (input: CreatePinInput): Promise<PinItem> => {
    const data = await apiRequest<PinItem | { pin: PinItem }>('/v1/pins', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return 'pin' in data ? data.pin : data;
  },
  deletePin: (id: string) =>
    apiRequest<{ deleted?: boolean; id?: string }>(`/v1/pins/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  reorderPins: async (input: ReorderPinsInput): Promise<PinItem[]> => {
    const data = await apiRequest<PinItem[] | { pins: PinItem[] }>('/v1/pins/reorder', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return Array.isArray(data) ? data : data.pins ?? [];
  },

  // Custom links / Satellites
  getLinks: async (): Promise<CustomLink[]> => {
    const data = await apiRequest<CustomLink[] | { links: CustomLink[] }>('/v1/links');
    return Array.isArray(data) ? data : data.links ?? [];
  },
  createLink: async (input: CreateCustomLinkInput): Promise<CustomLink> => {
    const data = await apiRequest<CustomLink | { link: CustomLink }>('/v1/links', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return 'link' in data ? data.link : data;
  },
  updateLink: async (id: string, input: UpdateCustomLinkInput): Promise<CustomLink> => {
    const data = await apiRequest<CustomLink | { link: CustomLink }>(`/v1/links/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return 'link' in data ? data.link : data;
  },
  deleteLink: (id: string) =>
    apiRequest<{ deleted?: boolean; id?: string }>(`/v1/links/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Game alias links
  getGameLinks: async (): Promise<GameLink[]> => {
    const data = await apiRequest<GameLink[] | { game_links: GameLink[]; links?: GameLink[] }>('/v1/game-links');
    return Array.isArray(data) ? data : data.game_links ?? data.links ?? [];
  },
  createGameLink: async (input: CreateGameLinkInput): Promise<GameLink> => {
    const data = await apiRequest<GameLink | { game_link: GameLink }>('/v1/game-links', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return 'game_link' in data ? data.game_link : data;
  },
  updateGameLink: async (id: string, input: UpdateGameLinkInput): Promise<GameLink> => {
    const data = await apiRequest<GameLink | { game_link: GameLink }>(`/v1/game-links/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return 'game_link' in data ? data.game_link : data;
  },
  deleteGameLink: (id: string) =>
    apiRequest<{ deleted?: boolean; id?: string }>(`/v1/game-links/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export interface LocalProbeResult {
  url: string;
  online: boolean;
  latencyMs: number | null;
  checkedAt: number;
}

/**
 * Opt-in local companion health probe (e.g. 127.0.0.1:8765, 127.0.0.1:8000).
 * Uses a short AbortController timeout and swallows offline failures cleanly.
 */
export async function probeLocalCompanion(url: string, timeoutMs = 1500): Promise<LocalProbeResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();

  try {
    await fetch(url, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    return {
      url,
      online: true,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      checkedAt: Date.now(),
    };
  } catch {
    return {
      url,
      online: false,
      latencyMs: null,
      checkedAt: Date.now(),
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export const LOCAL_COMPANION_DEFAULTS = [
  {
    id: 'chronicle-desktop',
    label: 'Chronicle Desktop',
    url: 'http://127.0.0.1:8765/health',
    port: 8765,
  },
  {
    id: 'tracker-desktop',
    label: 'Tracker Desktop',
    url: 'http://127.0.0.1:8000/health',
    port: 8000,
  },
] as const;
