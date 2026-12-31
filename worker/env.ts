export interface Env {
  /** Dedicated read/write Nexus D1 database */
  NEXUS_DB: D1Database;
  /** Shared Aether Account D1 database (AUTH writes only; Codex tables are READ-ONLY) */
  AUTH_DB: D1Database;
  /** Optional READ-ONLY Aether Archive D1 binding */
  ARCHIVE_DB?: D1Database;
  /** Optional READ-ONLY Aether Chronicle D1 binding */
  CHRONICLE_DB?: D1Database;
  /** Optional READ-ONLY Aether Tracker D1 binding */
  TRACKER_DB?: D1Database;
  /** Static SPA asset binding */
  ASSETS?: Fetcher;
  /** Shared HS256 signing secret (override via Wrangler secret in production) */
  JWT_SECRET?: string;
  ENVIRONMENT?: string;
  AETHER_CODEX_URL?: string;
  AETHER_ARCHIVE_URL?: string;
  AETHER_CHRONICLE_URL?: string;
  AETHER_TRACKER_URL?: string;
  /** Owner email allowed to read TRACKER_DB pulls (strict owner-gating). */
  OWNER_EMAIL?: string;
}

export interface JwtClaims {
  sub: string;
  email?: string;
  name?: string;
  iat?: number;
  exp?: number;
}
