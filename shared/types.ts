// ═══════════════════════════════════════════════════════════════════
//  shared/types.ts — Canonical Aether Nexus Domain & API Contracts
// ═══════════════════════════════════════════════════════════════════

export type ThemeId =
  | 'obsidian'
  | 'midnight-galaxy'
  | 'arctic-frost'
  | 'ocean-depths'
  | 'golden-hour'
  | 'modern-minimalist';

export type ViewMode = 'deck' | 'constellation';

export type AppId = 'nexus' | 'codex' | 'archive' | 'chronicle' | 'tracker' | 'satellite';

/** Indicates whether a payload section came from live D1 data, local sample fallback, or is unavailable. */
export type DataSource = 'd1' | 'sample' | 'unavailable';

// ── API Envelope ───────────────────────────────────────────────────

export interface ApiSuccess<T> {
  success: true;
  data: T;
  request_id: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
}

export interface ApiError {
  success: false;
  error: ApiErrorBody;
  request_id: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

// ── Auth ───────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  created_at?: number;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface AuthSession extends AuthTokens {
  user: AuthUser;
}

export interface RefreshResponse {
  access_token: string;
  expires_in: number;
  user: AuthUser | null;
}

// ── Preferences ────────────────────────────────────────────────────

export interface UserPreferences {
  user_id: string;
  theme_id: ThemeId;
  default_view: ViewMode;
  privacy_blur: boolean;
  show_local_probes: boolean;
  updated_at: number;
}

export interface UpdatePreferencesInput {
  theme_id?: ThemeId;
  default_view?: ViewMode;
  privacy_blur?: boolean;
  show_local_probes?: boolean;
}

// ── Ecosystem & Manifest ───────────────────────────────────────────

export interface EcosystemApp {
  id: AppId;
  name: string;
  short_name: string;
  tagline: string;
  url: string | null;
  internal_path: string | null;
  accent_token: string;
  icon: string;
  kind: 'core' | 'hub' | 'satellite';
  configured: boolean;
  read_only: boolean;
  health_url: string | null;
  local_probe_url?: string | null;
  local_probe_label?: string | null;
}

export interface EcosystemEmbedSnippet {
  manifest_url: string;
  script_snippet: string;
  html_snippet: string;
  version: string;
}

export interface EcosystemManifest {
  version: string;
  name: string;
  generated_at: number;
  hub_url: string | null;
  apps: EcosystemApp[];
  satellites: CustomLink[];
  embed: EcosystemEmbedSnippet;
}

export interface LocalProbeTarget {
  id: string;
  app_id: AppId;
  label: string;
  url: string;
  port: number;
}

export interface EcosystemStatusItem {
  id: AppId;
  name: string;
  url: string | null;
  configured: boolean;
  reachable: boolean;
  latency_ms: number | null;
  source: DataSource;
  binding_name: string;
  last_synced_at: string | null;
  record_count: number | null;
  message: string;
  restricted?: boolean;
}

export interface EcosystemStatusPayload {
  checked_at: number;
  environment: string;
  tracker_restricted: boolean;
  services: EcosystemStatusItem[];
  local_probes: LocalProbeTarget[];
}

// ── Pins ───────────────────────────────────────────────────────────

export interface PinItem {
  id: string;
  user_id: string;
  title: string;
  subtitle: string | null;
  app_id: AppId;
  href: string;
  icon: string;
  sort_order: number;
  created_at: number;
}

export interface CreatePinInput {
  title: string;
  subtitle?: string | null;
  app_id: AppId;
  href: string;
  icon?: string;
  sort_order?: number;
}

export interface ReorderPinsInput {
  ordered_ids: string[];
}

// ── Custom Links / Satellites ──────────────────────────────────────

export interface CustomLink {
  id: string;
  user_id: string;
  name: string;
  url: string;
  description: string | null;
  category: string;
  accent: string;
  icon: string;
  status_url: string | null;
  sort_order: number;
  created_at: number;
}

export interface CreateCustomLinkInput {
  name: string;
  url: string;
  description?: string | null;
  category?: string;
  accent?: string;
  icon?: string;
  status_url?: string | null;
  sort_order?: number;
}

export interface UpdateCustomLinkInput {
  name?: string;
  url?: string;
  description?: string | null;
  category?: string;
  accent?: string;
  icon?: string;
  status_url?: string | null;
  sort_order?: number;
}

// ── Game Alias Links ───────────────────────────────────────────────

export interface GameLink {
  id: string;
  user_id: string;
  slug: string;
  display_name: string;
  tracker_game_id: string | null;
  chronicle_game_name: string | null;
  archive_section_slug: string | null;
  codex_query: string | null;
  map_url: string | null;
  accent: string;
  sort_order: number;
}

export interface CreateGameLinkInput {
  slug: string;
  display_name: string;
  tracker_game_id?: string | null;
  chronicle_game_name?: string | null;
  archive_section_slug?: string | null;
  codex_query?: string | null;
  map_url?: string | null;
  accent?: string;
  sort_order?: number;
}

export interface UpdateGameLinkInput {
  slug?: string;
  display_name?: string;
  tracker_game_id?: string | null;
  chronicle_game_name?: string | null;
  archive_section_slug?: string | null;
  codex_query?: string | null;
  map_url?: string | null;
  accent?: string;
  sort_order?: number;
}

// ── Overview / Command Deck ────────────────────────────────────────

export interface OverviewStatMetric {
  label: string;
  value: string | number;
  sensitive?: boolean;
}

export interface OverviewAppCard {
  id: AppId;
  name: string;
  tagline: string;
  url: string | null;
  internal_path: string | null;
  accent_token: string;
  source: DataSource;
  restricted?: boolean;
  last_updated_at: string | null;
  headline_value: string;
  headline_label: string;
  metrics: OverviewStatMetric[];
}

export interface OverviewGameSpotlight {
  slug: string;
  display_name: string;
  accent: string;
  playtime_seconds: number;
  session_count: number;
  last_played_at: string | null;
  total_pulls: number | null;
  current_pity: number | null;
  soft_pity: number | null;
  guaranteed: boolean | null;
  tracker_restricted: boolean;
  guide_count: number;
  upcoming_event_title: string | null;
  upcoming_event_at: number | null;
  map_url: string | null;
  sources: {
    tracker: DataSource;
    chronicle: DataSource;
    archive: DataSource;
    codex: DataSource;
  };
}

export interface OverviewStats {
  total_tracked_games: number;
  total_playtime_seconds: number;
  total_pulls: number | null;
  total_guides: number;
  total_codex_items: number;
  upcoming_events_count: number;
  tracker_restricted: boolean;
}

export interface OverviewPayload {
  generated_at: number;
  user: AuthUser;
  stats: OverviewStats;
  apps: OverviewAppCard[];
  pins: PinItem[];
  games: OverviewGameSpotlight[];
  upcoming: CalendarEvent[];
  satellites: CustomLink[];
  sources: {
    nexus: DataSource;
    codex: DataSource;
    archive: DataSource;
    chronicle: DataSource;
    tracker: DataSource;
  };
}

// ── Search ─────────────────────────────────────────────────────────

export type SearchSource = 'codex' | 'archive' | 'chronicle' | 'tracker' | 'games' | 'links' | 'pins';

export interface SearchResult {
  id: string;
  source: SearchSource;
  category: string;
  title: string;
  subtitle: string | null;
  snippet: string | null;
  href: string;
  external: boolean;
  accent_token: string;
  score?: number;
  data_source: DataSource;
}

export interface SearchResponse {
  query: string;
  total: number;
  results: SearchResult[];
  groups: Record<SearchSource, SearchResult[]>;
  sources: {
    codex: DataSource;
    archive: DataSource;
    chronicle: DataSource;
    tracker: DataSource;
    nexus: DataSource;
  };
  tracker_restricted: boolean;
}

// ── Calendar ───────────────────────────────────────────────────────

export type CalendarSource = 'archive' | 'codex';

export type CalendarEventType = 'game_date' | 'phase' | 'event' | 'airing' | 'release';

export interface CalendarEvent {
  id: string;
  source: CalendarSource;
  event_type: CalendarEventType;
  title: string;
  subtitle: string | null;
  group_label: string;
  game_slug: string | null;
  accent: string;
  phase_label: string | null;
  server_label: string | null;
  notes: string | null;
  start_at: number;
  end_at: number | null;
  has_time: boolean;
  is_completed: boolean;
  href: string | null;
  data_source: DataSource;
}

export interface CalendarResponse {
  generated_at: number;
  events: CalendarEvent[];
  sources: {
    archive: DataSource;
    codex: DataSource;
  };
}

// ── Game Dossier ───────────────────────────────────────────────────

export interface TrackerPityGroup {
  id: string;
  label: string;
  current_pity: number;
  hard_pity: number | null;
  soft_pity: number | null;
  guaranteed: boolean;
  total_pulls: number;
  top_rarity_count: number;
}

export interface TrackerPullSummary {
  id: string;
  item_name: string;
  item_type: string;
  rarity: number;
  banner_name: string | null;
  pity: number | null;
  outcome: string | null;
  ts_ms: number;
}

export interface TrackerSection {
  source: DataSource;
  restricted: boolean;
  reason?: string | null;
  game_id: string | null;
  total_pulls: number;
  top_rarity_count: number;
  avg_pity: number | null;
  last_synced_at: string | null;
  pity_groups: TrackerPityGroup[];
  recent_notable_pulls: TrackerPullSummary[];
  url: string | null;
}

export interface ChronicleSessionSummary {
  id: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number;
  source_device: string;
  status: string;
}

export interface ChronicleSection {
  source: DataSource;
  game_name: string | null;
  total_seconds: number;
  session_count: number;
  avg_session_seconds: number;
  last_played_at: string | null;
  recent_sessions: ChronicleSessionSummary[];
  url: string | null;
}

export interface ArchiveGuideSummary {
  id: string;
  slug: string;
  title: string;
  category: string | null;
  summary: string | null;
  block_count: number;
  href: string | null;
}

export interface ArchiveSection {
  source: DataSource;
  page_slug: string | null;
  page_title: string | null;
  page_summary: string | null;
  guide_count: number;
  resource_count: number;
  guides: ArchiveGuideSummary[];
  upcoming_events: CalendarEvent[];
  url: string | null;
}

export interface CodexGameSummary {
  id: string;
  title: string;
  platform: string;
  status: string;
  rating: number | null;
  hours_played: number;
  notes: string | null;
}

export interface CodexSection {
  source: DataSource;
  query: string | null;
  game_entry: CodexGameSummary | null;
  related_notes: Array<{
    id: string;
    title: string;
    snippet: string | null;
    href: string | null;
  }>;
  url: string | null;
}

export interface GameListItem {
  link: GameLink;
  playtime_seconds: number;
  session_count: number;
  last_played_at: string | null;
  total_pulls: number | null;
  current_pity: number | null;
  hard_pity: number | null;
  guaranteed: boolean | null;
  tracker_restricted: boolean;
  guide_count: number;
  codex_status: string | null;
  codex_rating: number | null;
  upcoming_event_count: number;
  sources: {
    tracker: DataSource;
    chronicle: DataSource;
    archive: DataSource;
    codex: DataSource;
  };
}

export interface GameListResponse {
  games: GameListItem[];
  tracker_restricted: boolean;
  sources: {
    nexus: DataSource;
    tracker: DataSource;
    chronicle: DataSource;
    archive: DataSource;
    codex: DataSource;
  };
}

export interface GameDossier {
  link: GameLink;
  tracker: TrackerSection;
  chronicle: ChronicleSection;
  archive: ArchiveSection;
  codex: CodexSection;
  satellites: Array<{
    label: string;
    url: string;
    kind: 'map' | 'custom';
  }>;
}
