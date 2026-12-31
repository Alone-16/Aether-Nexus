-- ===================================================================
-- 0001_initial_nexus_schema.sql
-- Dedicated Aether Nexus D1 Database (aether_nexus_db)
-- ===================================================================

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id TEXT PRIMARY KEY,
    theme_id TEXT NOT NULL DEFAULT 'obsidian',
    default_view TEXT NOT NULL DEFAULT 'deck' CHECK (default_view IN ('deck', 'constellation')),
    privacy_blur INTEGER NOT NULL DEFAULT 0,
    show_local_probes INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS pinned_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT,
    app_id TEXT NOT NULL DEFAULT 'nexus',
    href TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'bookmark',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_pinned_items_user ON pinned_items(user_id, sort_order, created_at);

CREATE TABLE IF NOT EXISTS custom_links (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'Satellite',
    accent TEXT NOT NULL DEFAULT 'cyan',
    icon TEXT NOT NULL DEFAULT 'globe',
    status_url TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_custom_links_user ON custom_links(user_id, sort_order, created_at);

CREATE TABLE IF NOT EXISTS game_links (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    slug TEXT NOT NULL,
    display_name TEXT NOT NULL,
    tracker_game_id TEXT,
    chronicle_game_name TEXT,
    archive_section_slug TEXT,
    codex_query TEXT,
    map_url TEXT,
    accent TEXT NOT NULL DEFAULT 'cyan',
    sort_order INTEGER NOT NULL DEFAULT 0,
    UNIQUE (user_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_game_links_user ON game_links(user_id, sort_order, display_name);
