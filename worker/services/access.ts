import type { Env, JwtClaims } from '../env';

export interface TrackerAccessResult {
  allowed: boolean;
  restricted: boolean;
  reason: string | null;
}

/**
 * Owner-gating policy for TRACKER_DB (single-owner pull history database).
 * - If OWNER_EMAIL is set, strictly require matching authenticated claims.email.
 * - If OWNER_EMAIL is unset:
 *   - In production (ENVIRONMENT === 'production'), fail closed (restricted: true).
 *   - In development/local/test, allow authenticated local access.
 */
export function checkTrackerAccess(claims: JwtClaims, env: Env): TrackerAccessResult {
  const configuredOwner = (env.OWNER_EMAIL || '').trim().toLowerCase();
  const userEmail = (claims.email || '').trim().toLowerCase();
  const environment = (env.ENVIRONMENT || 'development').trim().toLowerCase();

  if (configuredOwner.length > 0) {
    if (userEmail && userEmail === configuredOwner) {
      return { allowed: true, restricted: false, reason: null };
    }
    return {
      allowed: false,
      restricted: true,
      reason: 'Aether Tracker pull data is restricted to the configured owner account.',
    };
  }

  if (environment === 'production') {
    return {
      allowed: false,
      restricted: true,
      reason: 'OWNER_EMAIL is not configured in production, so Tracker data is hidden in multi-user mode.',
    };
  }

  return { allowed: true, restricted: false, reason: null };
}
