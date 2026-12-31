import type { AuthUser } from '@shared/types';
import type { Env, JwtClaims } from '../env';
import {
  deriveUserIdFromEmail,
  hashPassword,
  hashToken,
  signJWT,
  verifyPassword,
} from '../services/jwt';
import { errorResponse, successResponse } from '../utils/response';

interface UserRow extends AuthUser {
  password_hash?: string | null;
}

interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: number;
}

async function issueTokens(
  request: Request,
  env: Env,
  requestId: string,
  user: AuthUser,
  deviceName?: string
): Promise<Response> {
  const accessToken = await signJWT(
    { sub: user.id, email: user.email, name: user.name || undefined },
    env.JWT_SECRET,
    900
  );
  const rawRefreshToken = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  const tokenHash = await hashToken(rawRefreshToken);
  const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
  const ipAddress = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
  const resolvedDevice = deviceName || request.headers.get('User-Agent') || 'Aether Nexus Web';

  await env.AUTH_DB.prepare(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, device_name, ip_address, expires_at, created_at, last_used_at)
     VALUES (?, ?, ?, ?, ?, ?, unixepoch(), unixepoch());`
  )
    .bind(crypto.randomUUID(), user.id, tokenHash, resolvedDevice, ipAddress, expiresAt)
    .run();

  return successResponse(
    {
      user,
      access_token: accessToken,
      refresh_token: rawRefreshToken,
      expires_in: 900,
    },
    requestId
  );
}

export async function handlePublicAuthRoutes(
  request: Request,
  env: Env,
  requestId: string,
  pathname: string
): Promise<Response | null> {
  const method = request.method;

  if (method === 'POST' && pathname === '/v1/auth/register') {
    let body: { email?: unknown; password?: unknown; name?: unknown; device_name?: unknown } = {};
    try {
      body = await request.json();
    } catch {
      // ignore empty body
    }

    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const deviceName = typeof body.device_name === 'string' ? body.device_name.slice(0, 120) : undefined;

    if (!email || !email.includes('@')) {
      return errorResponse('INVALID_INPUT', 'Valid email address required', requestId, 400);
    }
    if (!password || password.length < 6) {
      return errorResponse('INVALID_INPUT', 'Password must be at least 6 characters', requestId, 400);
    }

    const cleanEmail = email.toLowerCase().trim();
    const userId = deriveUserIdFromEmail(cleanEmail);

    const existing = await env.AUTH_DB.prepare(
      'SELECT id FROM users WHERE LOWER(TRIM(email)) = ? OR id = ?;'
    )
      .bind(cleanEmail, userId)
      .first<{ id: string }>();

    if (existing) {
      return errorResponse(
        'USER_EXISTS',
        'An Aether Account with this email already exists. Please sign in.',
        requestId,
        409
      );
    }

    const passwordHash = await hashPassword(password);
    const user: AuthUser = {
      id: userId,
      email: cleanEmail,
      name: name || cleanEmail.split('@')[0],
      picture: null,
    };

    await env.AUTH_DB.prepare(
      `INSERT INTO users (id, email, name, picture, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?, unixepoch())
       ON CONFLICT(id) DO UPDATE SET
         email = excluded.email,
         name = excluded.name,
         password_hash = excluded.password_hash;`
    )
      .bind(user.id, user.email, user.name, null, passwordHash)
      .run();

    return issueTokens(request, env, requestId, user, deviceName);
  }

  if (method === 'POST' && pathname === '/v1/auth/login') {
    let body: { email?: unknown; password?: unknown; device_name?: unknown } = {};
    try {
      body = await request.json();
    } catch {
      // ignore empty body
    }

    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const deviceName = typeof body.device_name === 'string' ? body.device_name.slice(0, 120) : undefined;

    if (!email || !email.includes('@')) {
      return errorResponse('INVALID_INPUT', 'Valid email address required', requestId, 400);
    }
    if (!password) {
      return errorResponse('INVALID_INPUT', 'Password required', requestId, 400);
    }

    const cleanEmail = email.toLowerCase().trim();
    const userId = deriveUserIdFromEmail(cleanEmail);

    const userRow = await env.AUTH_DB.prepare(
      'SELECT id, email, name, picture, password_hash FROM users WHERE LOWER(TRIM(email)) = ? OR id = ?;'
    )
      .bind(cleanEmail, userId)
      .first<UserRow>();

    if (!userRow) {
      return errorResponse('USER_NOT_FOUND', 'No Aether Account found with this email.', requestId, 401);
    }
    if (!userRow.password_hash) {
      return errorResponse('NO_PASSWORD', 'This account requires password registration.', requestId, 401);
    }

    const valid = await verifyPassword(password, userRow.password_hash);
    if (!valid) {
      return errorResponse('WRONG_PASSWORD', 'Incorrect password', requestId, 401);
    }

    return issueTokens(
      request,
      env,
      requestId,
      {
        id: userRow.id,
        email: userRow.email,
        name: userRow.name,
        picture: userRow.picture,
      },
      deviceName
    );
  }

  if (method === 'POST' && pathname === '/v1/auth/refresh') {
    let body: { refresh_token?: unknown } = {};
    try {
      body = await request.json();
    } catch {
      // ignore
    }

    const refreshToken = typeof body.refresh_token === 'string' ? body.refresh_token : '';
    if (!refreshToken) {
      return errorResponse('INVALID_INPUT', 'Missing refresh_token', requestId, 400);
    }

    const tokenHash = await hashToken(refreshToken);
    const record = await env.AUTH_DB.prepare(
      'SELECT id, user_id, token_hash, expires_at FROM refresh_tokens WHERE token_hash = ? AND expires_at > unixepoch();'
    )
      .bind(tokenHash)
      .first<RefreshTokenRow>();

    if (!record) {
      return errorResponse('INVALID_REFRESH_TOKEN', 'Refresh token expired or revoked', requestId, 401);
    }

    const extensionSeconds = 30 * 24 * 3600;
    await env.AUTH_DB.prepare(
      'UPDATE refresh_tokens SET last_used_at = unixepoch(), expires_at = unixepoch() + ? WHERE token_hash = ?;'
    )
      .bind(extensionSeconds, tokenHash)
      .run();

    const userRow = await env.AUTH_DB.prepare('SELECT id, email, name, picture FROM users WHERE id = ?;')
      .bind(record.user_id)
      .first<AuthUser>();

    const accessToken = await signJWT(
      {
        sub: record.user_id,
        email: userRow?.email || undefined,
        name: userRow?.name || undefined,
      },
      env.JWT_SECRET,
      900
    );

    return successResponse(
      {
        access_token: accessToken,
        expires_in: 900,
        user: userRow
          ? {
              id: userRow.id,
              email: userRow.email,
              name: userRow.name,
              picture: userRow.picture,
            }
          : null,
      },
      requestId
    );
  }

  if (method === 'POST' && pathname === '/v1/auth/logout') {
    let body: { refresh_token?: unknown } = {};
    try {
      body = await request.json();
    } catch {
      // ignore
    }
    if (typeof body.refresh_token === 'string' && body.refresh_token) {
      const tokenHash = await hashToken(body.refresh_token);
      await env.AUTH_DB.prepare('DELETE FROM refresh_tokens WHERE token_hash = ?;')
        .bind(tokenHash)
        .run();
    }
    return successResponse({ message: 'Logged out successfully' }, requestId);
  }

  return null;
}

export async function handleProtectedAuthRoutes(
  request: Request,
  env: Env,
  requestId: string,
  pathname: string,
  claims: JwtClaims
): Promise<Response | null> {
  if (request.method === 'GET' && pathname === '/v1/auth/me') {
    const user = await env.AUTH_DB.prepare(
      'SELECT id, email, name, picture, created_at FROM users WHERE id = ?;'
    )
      .bind(claims.sub)
      .first<AuthUser>();

    if (!user) {
      return errorResponse('USER_NOT_FOUND', 'User profile not found', requestId, 404);
    }
    return successResponse(user, requestId);
  }

  return null;
}
