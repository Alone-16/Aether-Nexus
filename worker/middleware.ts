import type { Env, JwtClaims } from './env';
import { verifyJWT } from './services/jwt';
import { errorResponse } from './utils/response';

export function handleCors(request: Request): Response | null {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Request-ID',
        'Access-Control-Max-Age': '86400',
      },
    });
  }
  return null;
}

export async function authenticateRequest(request: Request, env: Env): Promise<JwtClaims | null> {
  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const claims = await verifyJWT(token, env.JWT_SECRET);
    if (claims && claims.sub) return claims;
  }

  const cfEmail = request.headers.get('CF-Access-Authenticated-User-Email');
  const cfUserId = request.headers.get('CF-Access-Authenticated-User-Id');
  if (cfEmail) {
    const subId = cfUserId || 'cf_' + btoa(cfEmail).replace(/=/g, '');
    return {
      sub: subId,
      email: cfEmail,
      name: cfEmail.split('@')[0],
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 86400,
    };
  }

  return null;
}

export function requireAuthResponse(requestId: string): Response {
  return errorResponse(
    'UNAUTHORIZED',
    'Invalid or expired Aether Account session. Please sign in again.',
    requestId,
    401
  );
}
