import type {
  ArchiveGuideSummary,
  CalendarEvent,
  ChronicleSessionSummary,
  CodexGameSummary,
  CustomLink,
  GameLink,
  PinItem,
  TrackerPityGroup,
  TrackerPullSummary,
} from '@shared/types';

export function buildDefaultGameLinks(userId: string): GameLink[] {
  return [
    {
      id: 'gl_endfield',
      user_id: userId,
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
      id: 'gl_silver_palace',
      user_id: userId,
      slug: 'silver-palace',
      display_name: 'Silver Palace',
      tracker_game_id: 'silver_palace',
      chronicle_game_name: 'Silver Palace',
      archive_section_slug: 'silver-palace',
      codex_query: 'Silver Palace',
      map_url: 'https://silverpalace-map.example.com',
      accent: 'cyan',
      sort_order: 2,
    },
    {
      id: 'gl_nte',
      user_id: userId,
      slug: 'nte',
      display_name: 'Neverness to Everness',
      tracker_game_id: 'nte',
      chronicle_game_name: 'Neverness to Everness',
      archive_section_slug: 'neverness-to-everness',
      codex_query: 'NTE',
      map_url: null,
      accent: 'violet',
      sort_order: 3,
    },
    {
      id: 'gl_wuwa',
      user_id: userId,
      slug: 'wuwa',
      display_name: 'Wuthering Waves',
      tracker_game_id: 'wuwa',
      chronicle_game_name: 'Wuthering Waves',
      archive_section_slug: 'wuthering-waves',
      codex_query: 'Wuthering Waves',
      map_url: null,
      accent: 'emerald',
      sort_order: 4,
    },
  ];
}

export function buildDefaultCustomLinks(userId: string, nowSec: number): CustomLink[] {
  return [
    {
      id: 'lnk_sp_map',
      user_id: userId,
      name: 'SP Map',
      url: 'https://silverpalace-map.example.com',
      description: 'Interactive Silver Palace district, chest, and anomaly map.',
      category: 'Map',
      accent: 'cyan',
      icon: 'map',
      status_url: null,
      sort_order: 1,
      created_at: nowSec,
    },
  ];
}

export function buildDefaultPins(userId: string, nowSec: number): PinItem[] {
  return [
    {
      id: 'pin_endfield_dossier',
      user_id: userId,
      title: 'Endfield Dossier',
      subtitle: 'AIC guides, pity & sessions',
      app_id: 'nexus',
      href: '/games/endfield',
      icon: 'crosshair',
      sort_order: 1,
      created_at: nowSec,
    },
    {
      id: 'pin_calendar',
      user_id: userId,
      title: 'Patch Calendar',
      subtitle: 'Archive resets & airing',
      app_id: 'archive',
      href: '/calendar',
      icon: 'calendar',
      sort_order: 2,
      created_at: nowSec,
    },
  ];
}

export interface SampleTrackerGameData {
  game_id: string;
  total_pulls: number;
  top_rarity_count: number;
  avg_pity: number;
  last_synced_at: string;
  pity_groups: TrackerPityGroup[];
  recent_notable_pulls: TrackerPullSummary[];
}

export interface SampleChronicleGameData {
  game_name: string;
  total_seconds: number;
  session_count: number;
  last_played_at: string;
  recent_sessions: ChronicleSessionSummary[];
}

export interface SampleArchiveGameData {
  page_slug: string;
  page_title: string;
  page_summary: string;
  resource_count: number;
  guides: ArchiveGuideSummary[];
}

export interface SampleCodexGameData {
  game_entry: CodexGameSummary;
  related_notes: Array<{
    id: string;
    title: string;
    snippet: string;
    href: string;
  }>;
}

export function getSampleTrackerGames(nowMs = Date.now()): Record<string, SampleTrackerGameData> {
  const hour = 3600_000;
  return {
    endfield: {
      game_id: 'endfield',
      total_pulls: 184,
      top_rarity_count: 3,
      avg_pity: 54.3,
      last_synced_at: new Date(nowMs - 2 * hour).toISOString(),
      pity_groups: [
        {
          id: 'char_limited',
          label: 'Chartered Headhunting',
          current_pity: 62,
          soft_pity: 65,
          hard_pity: 80,
          guaranteed: true,
          total_pulls: 124,
          top_rarity_count: 2,
        },
        {
          id: 'weapon_arsenal',
          label: 'Arsenal Exchange',
          current_pity: 28,
          soft_pity: 40,
          hard_pity: 50,
          guaranteed: false,
          total_pulls: 60,
          top_rarity_count: 1,
        },
      ],
      recent_notable_pulls: [
        {
          id: 'tr_ef_1',
          item_name: 'Laevatain',
          item_type: 'operator',
          rarity: 6,
          banner_name: 'Scorched Horizon',
          pity: 68,
          outcome: 'won',
          ts_ms: nowMs - 14 * hour,
        },
        {
          id: 'tr_ef_2',
          item_name: 'Perlica',
          item_type: 'operator',
          rarity: 5,
          banner_name: 'Scorched Horizon',
          pity: 9,
          outcome: null,
          ts_ms: nowMs - 16 * hour,
        },
        {
          id: 'tr_ef_3',
          item_name: 'Forgeborn Scathe',
          item_type: 'weapon',
          rarity: 6,
          banner_name: 'Arsenal Exchange',
          pity: 41,
          outcome: 'won',
          ts_ms: nowMs - 48 * hour,
        },
      ],
    },
    silver_palace: {
      game_id: 'silver_palace',
      total_pulls: 96,
      top_rarity_count: 2,
      avg_pity: 42.0,
      last_synced_at: new Date(nowMs - 5 * hour).toISOString(),
      pity_groups: [
        {
          id: 'featured_dossier',
          label: 'Featured Inquiry',
          current_pity: 44,
          soft_pity: 60,
          hard_pity: 80,
          guaranteed: false,
          total_pulls: 76,
          top_rarity_count: 2,
        },
        {
          id: 'relic_banner',
          label: 'Clockwork Relics',
          current_pity: 12,
          soft_pity: 45,
          hard_pity: 60,
          guaranteed: false,
          total_pulls: 20,
          top_rarity_count: 0,
        },
      ],
      recent_notable_pulls: [
        {
          id: 'tr_sp_1',
          item_name: 'Vespera Vale',
          item_type: 'character',
          rarity: 5,
          banner_name: 'Fogbound Nocturne',
          pity: 49,
          outcome: 'won',
          ts_ms: nowMs - 26 * hour,
        },
      ],
    },
    nte: {
      game_id: 'nte',
      total_pulls: 64,
      top_rarity_count: 1,
      avg_pity: 51.0,
      last_synced_at: new Date(nowMs - 11 * hour).toISOString(),
      pity_groups: [
        {
          id: 'anomaly_featured',
          label: 'Anomaly Signal',
          current_pity: 13,
          soft_pity: 60,
          hard_pity: 75,
          guaranteed: false,
          total_pulls: 64,
          top_rarity_count: 1,
        },
      ],
      recent_notable_pulls: [
        {
          id: 'tr_nte_1',
          item_name: 'Zero Drift',
          item_type: 'character',
          rarity: 5,
          banner_name: 'Hethereau Rush',
          pity: 51,
          outcome: 'won',
          ts_ms: nowMs - 64 * hour,
        },
      ],
    },
    wuwa: {
      game_id: 'wuwa',
      total_pulls: 312,
      top_rarity_count: 5,
      avg_pity: 56.4,
      last_synced_at: new Date(nowMs - 3 * hour).toISOString(),
      pity_groups: [
        {
          id: 'char_event',
          label: 'Featured Resonator',
          current_pity: 71,
          soft_pity: 66,
          hard_pity: 80,
          guaranteed: true,
          total_pulls: 218,
          top_rarity_count: 4,
        },
        {
          id: 'weapon_event',
          label: 'Featured Weapon',
          current_pity: 32,
          soft_pity: 65,
          hard_pity: 80,
          guaranteed: false,
          total_pulls: 94,
          top_rarity_count: 1,
        },
      ],
      recent_notable_pulls: [
        {
          id: 'tr_wuwa_1',
          item_name: 'Carlotta',
          item_type: 'character',
          rarity: 5,
          banner_name: 'When Winter Breaks',
          pity: 64,
          outcome: 'won',
          ts_ms: nowMs - 36 * hour,
        },
        {
          id: 'tr_wuwa_2',
          item_name: 'Verina',
          item_type: 'character',
          rarity: 5,
          banner_name: 'When Winter Breaks',
          pity: 72,
          outcome: 'lost',
          ts_ms: nowMs - 96 * hour,
        },
      ],
    },
  };
}

export function getSampleChronicleGames(nowMs = Date.now()): Record<string, SampleChronicleGameData> {
  const hour = 3600_000;
  return {
    'arknights: endfield': {
      game_name: 'Arknights: Endfield',
      total_seconds: 142 * 3600 + 30 * 60,
      session_count: 48,
      last_played_at: new Date(nowMs - 4 * hour).toISOString(),
      recent_sessions: [
        {
          id: 'cs_ef_1',
          started_at: new Date(nowMs - 6 * hour).toISOString(),
          ended_at: new Date(nowMs - 4 * hour).toISOString(),
          duration_seconds: 7200,
          source_device: 'windows-pc',
          status: 'completed',
        },
        {
          id: 'cs_ef_2',
          started_at: new Date(nowMs - 30 * hour).toISOString(),
          ended_at: new Date(nowMs - 27 * hour).toISOString(),
          duration_seconds: 10800,
          source_device: 'windows-pc',
          status: 'completed',
        },
        {
          id: 'cs_ef_3',
          started_at: new Date(nowMs - 56 * hour).toISOString(),
          ended_at: new Date(nowMs - 54.5 * hour).toISOString(),
          duration_seconds: 5400,
          source_device: 'windows-pc',
          status: 'completed',
        },
      ],
    },
    'silver palace': {
      game_name: 'Silver Palace',
      total_seconds: 58 * 3600 + 15 * 60,
      session_count: 21,
      last_played_at: new Date(nowMs - 19 * hour).toISOString(),
      recent_sessions: [
        {
          id: 'cs_sp_1',
          started_at: new Date(nowMs - 21 * hour).toISOString(),
          ended_at: new Date(nowMs - 19 * hour).toISOString(),
          duration_seconds: 7200,
          source_device: 'windows-pc',
          status: 'completed',
        },
        {
          id: 'cs_sp_2',
          started_at: new Date(nowMs - 46 * hour).toISOString(),
          ended_at: new Date(nowMs - 43.25 * hour).toISOString(),
          duration_seconds: 9900,
          source_device: 'windows-pc',
          status: 'completed',
        },
      ],
    },
    'neverness to everness': {
      game_name: 'Neverness to Everness',
      total_seconds: 34 * 3600 + 45 * 60,
      session_count: 14,
      last_played_at: new Date(nowMs - 42 * hour).toISOString(),
      recent_sessions: [
        {
          id: 'cs_nte_1',
          started_at: new Date(nowMs - 44 * hour).toISOString(),
          ended_at: new Date(nowMs - 42 * hour).toISOString(),
          duration_seconds: 7200,
          source_device: 'windows-pc',
          status: 'completed',
        },
      ],
    },
    'wuthering waves': {
      game_name: 'Wuthering Waves',
      total_seconds: 218 * 3600 + 10 * 60,
      session_count: 76,
      last_played_at: new Date(nowMs - 12 * hour).toISOString(),
      recent_sessions: [
        {
          id: 'cs_wuwa_1',
          started_at: new Date(nowMs - 13.5 * hour).toISOString(),
          ended_at: new Date(nowMs - 12 * hour).toISOString(),
          duration_seconds: 5400,
          source_device: 'windows-pc',
          status: 'completed',
        },
        {
          id: 'cs_wuwa_2',
          started_at: new Date(nowMs - 38 * hour).toISOString(),
          ended_at: new Date(nowMs - 35.5 * hour).toISOString(),
          duration_seconds: 9000,
          source_device: 'windows-pc',
          status: 'completed',
        },
      ],
    },
  };
}

export function getSampleArchiveGames(): Record<string, SampleArchiveGameData> {
  return {
    'arknights-endfield': {
      page_slug: 'arknights-endfield',
      page_title: 'Arknights: Endfield',
      page_summary: 'Talos-II progression priorities, Delta Bot quests, AIC factory blueprints, and squad notes.',
      resource_count: 4,
      guides: [
        {
          id: 'guide_ef_start',
          slug: 'getting-started',
          title: 'Getting Started & Daily Loop',
          category: 'Progression',
          summary: 'Core onboarding priorities and daily sanity/factory routine for Talos-II.',
          block_count: 5,
          href: '/games/endfield',
        },
        {
          id: 'guide_ef_quests',
          slug: 'quests-and-items',
          title: 'Quests, Terminals & Delta Bots',
          category: 'Exploration',
          summary: 'Tracked exploration quests, Delta Bot sightings, files, and field chests.',
          block_count: 2,
          href: '/games/endfield',
        },
        {
          id: 'guide_ef_aic',
          slug: 'aic-factory',
          title: 'AIC Factory & Power Grid',
          category: 'Base & Logistics',
          summary: 'Power relay layout, production ratios, and outpost automation notes.',
          block_count: 2,
          href: '/games/endfield',
        },
        {
          id: 'guide_ef_teams',
          slug: 'operators-and-banners',
          title: 'Operators, Teams & Banners',
          category: 'Combat',
          summary: 'Squad synergy notes, gear priorities, and banner planning rules.',
          block_count: 2,
          href: '/games/endfield',
        },
      ],
    },
    'silver-palace': {
      page_slug: 'silver-palace',
      page_title: 'Silver Palace',
      page_summary: 'Silvernia district routes, detective case notes, anomaly triggers, and map pins.',
      resource_count: 3,
      guides: [
        {
          id: 'guide_sp_districts',
          slug: 'district-routes',
          title: 'Silvernia District Exploration Loop',
          category: 'Exploration',
          summary: 'Fast-travel loops synced with SP Map markers for chests and echoes.',
          block_count: 4,
          href: '/games/silver-palace',
        },
        {
          id: 'guide_sp_cases',
          slug: 'case-files',
          title: 'Case Files & Evidence Ledger',
          category: 'Story',
          summary: 'Key deductions and missable branching clues across Chapter II.',
          block_count: 3,
          href: '/games/silver-palace',
        },
      ],
    },
    'neverness-to-everness': {
      page_slug: 'neverness-to-everness',
      page_title: 'Neverness to Everness',
      page_summary: 'Hethereau anomaly commissions, garage tuning, and urban traversal notes.',
      resource_count: 2,
      guides: [
        {
          id: 'guide_nte_loop',
          slug: 'hethereau-loop',
          title: 'Hethereau Weekly Loop',
          category: 'Progression',
          summary: 'Commission routing, property income timers, and anomaly boss resets.',
          block_count: 3,
          href: '/games/nte',
        },
      ],
    },
    'wuthering-waves': {
      page_slug: 'wuthering-waves',
      page_title: 'Wuthering Waves',
      page_summary: 'Echo farming routes, Tower of Adversity clears, and Resonator build benchmarks.',
      resource_count: 5,
      guides: [
        {
          id: 'guide_wuwa_toa',
          slug: 'tower-of-adversity',
          title: 'Tower of Adversity Rotation Notes',
          category: 'Endgame',
          summary: 'Elemental buff splits and recommended 3-team energy allocations.',
          block_count: 4,
          href: '/games/wuwa',
        },
        {
          id: 'guide_wuwa_echo',
          slug: 'echo-tuning',
          title: 'Echo Substat & Tuner Thresholds',
          category: 'Builds',
          summary: 'When to stop rolling at +15 vs pushing for double-crit.',
          block_count: 3,
          href: '/games/wuwa',
        },
      ],
    },
  };
}

export function getSampleCodexGames(): Record<string, SampleCodexGameData> {
  return {
    endfield: {
      game_entry: {
        id: 'cx_ef',
        title: 'Arknights: Endfield',
        platform: 'pc',
        status: 'playing',
        rating: 9.0,
        hours_played: 142.5,
        notes: 'Finished Valley IV power grid; saving Oroberyl for next limited operator.',
      },
      related_notes: [
        {
          id: 'note_ef_1',
          title: 'Endfield AIC Ratio Cheatsheet',
          snippet: 'Keep Ferrium smelting bus isolated from Originium power fuel lines.',
          href: '/games/endfield',
        },
      ],
    },
    'silver palace': {
      game_entry: {
        id: 'cx_sp',
        title: 'Silver Palace',
        platform: 'pc',
        status: 'playing',
        rating: 8.6,
        hours_played: 58.2,
        notes: 'Tracking Foundry Quarter collectibles with SP Map.',
      },
      related_notes: [
        {
          id: 'note_sp_1',
          title: 'Silver Palace Deduction Clues',
          snippet: 'Clocktower receipt unlocks secret alley vendor before Act III.',
          href: '/games/silver-palace',
        },
      ],
    },
    nte: {
      game_entry: {
        id: 'cx_nte',
        title: 'Neverness to Everness',
        platform: 'pc',
        status: 'playing',
        rating: 8.2,
        hours_played: 34.8,
        notes: 'Testing drift builds and anomaly commission pacing.',
      },
      related_notes: [],
    },
    'wuthering waves': {
      game_entry: {
        id: 'cx_wuwa',
        title: 'Wuthering Waves',
        platform: 'both',
        status: 'playing',
        rating: 9.1,
        hours_played: 218.2,
        notes: 'At 71 guaranteed pity on Featured Resonator — hold for next patch reveal.',
      },
      related_notes: [
        {
          id: 'note_wuwa_1',
          title: 'WuWa Patch Pull Plan',
          snippet: 'Guaranteed on char banner; weapon banner sitting at 32 pity.',
          href: '/games/wuwa',
        },
      ],
    },
  };
}

export function getSampleCalendarEvents(nowSec = Math.floor(Date.now() / 1000)): CalendarEvent[] {
  const hour = 3600;
  const day = 86400;
  return [
    {
      id: 'cal_ef_reset',
      source: 'archive',
      event_type: 'game_date',
      title: 'Endfield AIC Factory & Daily Reset',
      subtitle: 'Arknights: Endfield',
      group_label: 'Arknights: Endfield',
      game_slug: 'endfield',
      accent: 'amber',
      phase_label: 'Daily Loop',
      server_label: '04:00 Reset',
      notes: 'Collect passive Valley IV production queues and clear Sanity stages.',
      start_at: nowSec + 3 * hour,
      end_at: null,
      has_time: true,
      is_completed: false,
      href: '/games/endfield',
      data_source: 'sample',
    },
    {
      id: 'cal_cx_air_1',
      source: 'codex',
      event_type: 'airing',
      title: 'Frieren: Beyond Journey’s End — Ep 14',
      subtitle: 'Aether Codex Airing',
      group_label: 'Anime Airing',
      game_slug: null,
      accent: 'blue',
      phase_label: 'Episode 14',
      server_label: 'UTC',
      notes: 'Scheduled weekly broadcast synced from Codex airing cache.',
      start_at: nowSec + 8 * hour,
      end_at: null,
      has_time: true,
      is_completed: false,
      href: null,
      data_source: 'sample',
    },
    {
      id: 'cal_sp_case',
      source: 'archive',
      event_type: 'event',
      title: 'Silver Palace: Fogbound Nocturne Phase End',
      subtitle: 'Silver Palace',
      group_label: 'Silver Palace',
      game_slug: 'silver-palace',
      accent: 'cyan',
      phase_label: 'v1.2 · Phase 1',
      server_label: 'Asia UTC+8',
      notes: 'Claim remaining Inquiry event rewards and check SP Map markers.',
      start_at: nowSec + day + 4 * hour,
      end_at: nowSec + day + 10 * hour,
      has_time: true,
      is_completed: false,
      href: '/games/silver-palace',
      data_source: 'sample',
    },
    {
      id: 'cal_wuwa_toa',
      source: 'archive',
      event_type: 'phase',
      title: 'Tower of Adversity Reset',
      subtitle: 'Wuthering Waves',
      group_label: 'Wuthering Waves',
      game_slug: 'wuwa',
      accent: 'emerald',
      phase_label: 'Hazard Zone',
      server_label: '04:00 Reset',
      notes: 'New elemental rotation; verify Carlotta & Verina energy splits.',
      start_at: nowSec + 2 * day + 2 * hour,
      end_at: null,
      has_time: true,
      is_completed: false,
      href: '/games/wuwa',
      data_source: 'sample',
    },
    {
      id: 'cal_cx_air_2',
      source: 'codex',
      event_type: 'airing',
      title: 'Apothecary Diaries S2 — Ep 9',
      subtitle: 'Aether Codex Airing',
      group_label: 'Anime Airing',
      game_slug: null,
      accent: 'blue',
      phase_label: 'Episode 9',
      server_label: 'UTC',
      notes: 'Tracked on your Watching list in Aether Codex.',
      start_at: nowSec + 3 * day + 5 * hour,
      end_at: null,
      has_time: true,
      is_completed: false,
      href: null,
      data_source: 'sample',
    },
    {
      id: 'cal_nte_stream',
      source: 'archive',
      event_type: 'event',
      title: 'NTE Developer Livestream & Codes',
      subtitle: 'Neverness to Everness',
      group_label: 'Neverness to Everness',
      game_slug: 'nte',
      accent: 'violet',
      phase_label: 'Preview',
      server_label: '12:00 UTC',
      notes: 'Patch preview stream — open Aether Bingo board before start.',
      start_at: nowSec + 5 * day + 1 * hour,
      end_at: nowSec + 5 * day + 3 * hour,
      has_time: true,
      is_completed: false,
      href: '/games/nte',
      data_source: 'sample',
    },
  ];
}
