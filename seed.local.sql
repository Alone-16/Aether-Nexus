-- ===================================================================
-- seed.local.sql — Local development seed for NEXUS_DB (aether_nexus_db)
-- Seeded for local dev account: usr_ZGV2QGFldGhlci5sb2NhbA (dev@aether.local)
-- ===================================================================

INSERT OR IGNORE INTO user_preferences (user_id, theme_id, default_view, privacy_blur, show_local_probes, updated_at)
VALUES ('usr_ZGV2QGFldGhlci5sb2NhbA', 'obsidian', 'deck', 0, 0, unixepoch());

INSERT OR IGNORE INTO game_links (
    id, user_id, slug, display_name, tracker_game_id, chronicle_game_name,
    archive_section_slug, codex_query, map_url, accent, sort_order
)
VALUES
  (
    'gl_endfield',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'endfield',
    'Arknights: Endfield',
    'endfield',
    'Arknights: Endfield',
    'arknights-endfield',
    'Endfield',
    NULL,
    'amber',
    1
  ),
  (
    'gl_silver_palace',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'silver-palace',
    'Silver Palace',
    'silver_palace',
    'Silver Palace',
    'silver-palace',
    'Silver Palace',
    'https://silverpalace-map.example.com',
    'cyan',
    2
  ),
  (
    'gl_nte',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'nte',
    'Neverness to Everness',
    'nte',
    'Neverness to Everness',
    'neverness-to-everness',
    'NTE',
    NULL,
    'violet',
    3
  ),
  (
    'gl_wuwa',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'wuwa',
    'Wuthering Waves',
    'wuwa',
    'Wuthering Waves',
    'wuthering-waves',
    'Wuthering Waves',
    NULL,
    'emerald',
    4
  );

INSERT OR IGNORE INTO custom_links (
    id, user_id, name, url, description, category, accent, icon, status_url, sort_order, created_at
)
VALUES
  (
    'lnk_sp_map',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'SP Map',
    'https://silverpalace-map.example.com',
    'Interactive Silver Palace district, chest, and anomaly map.',
    'Map',
    'cyan',
    'map',
    NULL,
    1,
    unixepoch()
  ),
  (
    'lnk_bingo',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'Aether Bingo',
    'https://bingo.example.com',
    'Co-op patch bingo board for livestream reveals and weekly challenges.',
    'Utility',
    'amber',
    'grid',
    NULL,
    2,
    unixepoch()
  ),
  (
    'lnk_tps',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'TPS Telemetry',
    'https://tps.example.com',
    'Local performance timing sheet and benchmark log mirror.',
    'Tool',
    'emerald',
    'activity',
    NULL,
    3,
    unixepoch()
  );

INSERT OR IGNORE INTO pinned_items (
    id, user_id, title, subtitle, app_id, href, icon, sort_order, created_at
)
VALUES
  (
    'pin_endfield_dossier',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'Endfield Dossier',
    'AIC guides, pity & sessions',
    'nexus',
    '/games/endfield',
    'crosshair',
    1,
    unixepoch()
  ),
  (
    'pin_sp_map',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'SP Map',
    'Silver Palace districts',
    'satellite',
    'https://silverpalace-map.example.com',
    'map',
    2,
    unixepoch()
  ),
  (
    'pin_wuwa_pulls',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'WuWa Pull Log',
    'Current banner pity check',
    'tracker',
    '/games/wuwa',
    'sparkles',
    3,
    unixepoch()
  ),
  (
    'pin_calendar',
    'usr_ZGV2QGFldGhlci5sb2NhbA',
    'Patch Calendar',
    'Archive resets & airing',
    'archive',
    '/calendar',
    'calendar',
    4,
    unixepoch()
  );
