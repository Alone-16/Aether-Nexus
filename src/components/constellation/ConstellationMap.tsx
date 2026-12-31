import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Compass,
  ExternalLink,
  LocateFixed,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import type { AppId, CustomLink, DataSource, GameListItem, OverviewAppCard } from '@shared/types';
import { useNexus } from '@/context/NexusContext';
import { formatHoursCompact, getAppAccentVar, resolveAccentColor, safeHref } from '@/lib/format';
import { StatusBadge } from '@/components/deck/StatusBadge';

type NodeKind = 'hub' | 'app' | 'game' | 'satellite';

interface ConstellationNode {
  id: string;
  kind: NodeKind;
  label: string;
  shortLabel: string;
  subtitle: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  source?: DataSource;
  restricted?: boolean;
  href?: string | null;
  external?: boolean;
  secondaryHref?: string | null;
  secondaryLabel?: string;
  metrics: Array<{ label: string; value: string; sensitive?: boolean }>;
  pityRatio?: number | null;
  appId?: AppId;
}

interface ConstellationEdge {
  id: string;
  from: string;
  to: string;
  color: string;
  kind: 'primary' | 'link' | 'satellite';
}

const CX = 500;
const CY = 330;
const APP_RING = 128;
const GAME_RING = 228;
const SAT_RING = 296;

function polar(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: Math.round((cx + Math.cos(rad) * radius) * 10) / 10,
    y: Math.round((cy + Math.sin(rad) * radius) * 10) / 10,
  };
}

function formatShortGameLabel(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= 16) return trimmed;
  // Drop subtitle prefix before ":" when concise (e.g. "Arknights: Endfield" -> "Endfield")
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx !== -1) {
    const afterColon = trimmed.slice(colonIdx + 1).trim();
    if (afterColon.length >= 3 && afterColon.length <= 16) return afterColon;
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 3) {
    const initials = words.map((w) => w[0]?.toUpperCase() ?? '').join('');
    if (initials.length >= 2 && initials.length <= 5) return initials;
  }
  const stopWords = new Set(['to', 'of', 'the', 'and', 'for', 'in', 'on', 'a', 'an']);
  const kept = words.slice(0, 2);
  while (kept.length > 1 && stopWords.has(kept[kept.length - 1].toLowerCase())) {
    kept.pop();
  }
  const joined = kept.join(' ');
  return joined.length <= 16 ? joined : `${trimmed.slice(0, 14).trimEnd()}…`;
}

function normalizeUrlForMatch(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().replace(/\/+$/, '').toLowerCase();
}

export interface ConstellationMapProps {
  className?: string;
  compact?: boolean;
}

export function ConstellationMap({ className = '', compact = false }: ConstellationMapProps) {
  const { overview, games, links, ecosystem } = useNexus();
  const [selectedId, setSelectedId] = useState<string>('hub:nexus');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  const { nodes, edges } = useMemo(() => {
    const builtNodes: ConstellationNode[] = [];
    const builtEdges: ConstellationEdge[] = [];

    // 1. Center Hub
    builtNodes.push({
      id: 'hub:nexus',
      kind: 'hub',
      label: 'Aether Nexus',
      shortLabel: 'Nexus',
      subtitle: 'Central command observatory',
      x: CX,
      y: CY,
      radius: 34,
      color: 'var(--accent)',
      source: overview?.sources?.nexus ?? 'd1',
      href: '/status',
      metrics: [
        { label: 'Tracked games', value: String(overview?.stats?.total_tracked_games ?? games.length) },
        {
          label: 'Total playtime',
          value: formatHoursCompact(overview?.stats?.total_playtime_seconds ?? 0),
        },
        {
          label: 'Total pulls',
          value: overview?.stats?.tracker_restricted
            ? 'Restricted'
            : overview?.stats?.total_pulls != null
              ? overview.stats.total_pulls.toLocaleString()
              : '—',
          sensitive: !overview?.stats?.tracker_restricted,
        },
        { label: 'Guides', value: String(overview?.stats?.total_guides ?? 0) },
      ],
    });

    // 2. Core 4 Apps on Inner Ring (diagonals for balanced observatory symmetry)
    const fallbackApps: Array<Partial<OverviewAppCard> & { id: AppId; name: string; tagline: string }> = [
      { id: 'codex', name: 'Aether Codex', tagline: 'Library & airing schedule', internal_path: '/calendar' },
      { id: 'archive', name: 'Aether Archive', tagline: 'Guides & patch calendar', internal_path: '/games' },
      { id: 'chronicle', name: 'Aether Chronicle', tagline: 'Playtime & sessions', internal_path: '/games' },
      { id: 'tracker', name: 'Aether Tracker', tagline: 'Pulls & pity telemetry', internal_path: '/games' },
    ];

    const appAngles: Record<string, number> = {
      codex: -48,
      archive: 48,
      chronicle: 132,
      tracker: -132,
    };

    const sourceApps = overview?.apps?.length ? overview.apps : fallbackApps;
    for (const app of sourceApps) {
      if (app.id === 'nexus' || app.id === 'satellite') continue;
      const angle = appAngles[app.id] ?? 0;
      const pos = polar(CX, CY, APP_RING, angle);
      const color = getAppAccentVar(app.id);
      const ecoApp = ecosystem?.apps?.find((e) => e.id === app.id);
      const nodeId = `app:${app.id}`;

      builtNodes.push({
        id: nodeId,
        kind: 'app',
        appId: app.id,
        label: app.name,
        shortLabel: app.name.replace(/^Aether\s+/i, ''),
        subtitle: app.tagline,
        x: pos.x,
        y: pos.y,
        radius: 25,
        color,
        source: app.source,
        restricted: app.restricted,
        href: app.internal_path || '/games',
        external: false,
        secondaryHref: safeHref(app.url ?? ecoApp?.url),
        secondaryLabel: 'Launch app',
        metrics: [
          ...(app.headline_value
            ? [
                {
                  label: app.headline_label || 'Primary',
                  value: app.restricted ? 'Restricted' : app.headline_value,
                  sensitive: app.id === 'tracker' && !app.restricted,
                },
              ]
            : []),
          ...(app.metrics ?? []).slice(0, 3).map((m) => ({
            label: m.label,
            value: String(m.value),
            sensitive: m.sensitive,
          })),
        ],
      });

      builtEdges.push({
        id: `edge:hub-${nodeId}`,
        from: 'hub:nexus',
        to: nodeId,
        color,
        kind: 'primary',
      });
    }

    // 3. Game Nodes on Middle Ring
    const gameItems: Array<{
      slug: string;
      name: string;
      accent: string;
      playtime: number;
      pulls: number | null;
      pity: number | null;
      hardPity: number;
      guides: number;
      restricted: boolean;
      mapUrl: string | null;
      hasTracker: boolean;
      hasChronicle: boolean;
      hasArchive: boolean;
      hasCodex: boolean;
    }> =
      games.length > 0
        ? games.slice(0, 8).map((g: GameListItem) => ({
            slug: g.link.slug,
            name: g.link.display_name,
            accent: resolveAccentColor(g.link.accent, 'var(--accent)'),
            playtime: g.playtime_seconds,
            pulls: g.total_pulls,
            pity: g.current_pity,
            hardPity: g.hard_pity ?? 80,
            guides: g.guide_count,
            restricted: g.tracker_restricted,
            mapUrl: g.link.map_url,
            hasTracker: Boolean(g.link.tracker_game_id),
            hasChronicle: Boolean(g.link.chronicle_game_name),
            hasArchive: Boolean(g.link.archive_section_slug),
            hasCodex: Boolean(g.link.codex_query),
          }))
        : (overview?.games ?? []).slice(0, 8).map((g) => ({
            slug: g.slug,
            name: g.display_name,
            accent: resolveAccentColor(g.accent, 'var(--accent)'),
            playtime: g.playtime_seconds,
            pulls: g.total_pulls,
            pity: g.current_pity,
            hardPity: 80,
            guides: g.guide_count,
            restricted: g.tracker_restricted,
            mapUrl: g.map_url,
            hasTracker: g.sources.tracker !== 'unavailable',
            hasChronicle: g.sources.chronicle !== 'unavailable',
            hasArchive: g.sources.archive !== 'unavailable',
            hasCodex: g.sources.codex !== 'unavailable',
          }));

    const gameAngles = gameItems.map((_, idx) => {
      const count = gameItems.length || 1;
      if (count === 4) return [0, 90, 180, 270][idx];
      return Math.round((idx * 360) / count);
    });

    const nodeIds = new Set(builtNodes.map((n) => n.id));
    const mapUrlToGameNode = new Map<string, string>();

    gameItems.forEach((game, idx) => {
      const pos = polar(CX, CY, GAME_RING, gameAngles[idx]);
      const nodeId = `game:${game.slug}`;
      const short = formatShortGameLabel(game.name);
      const pityRatio =
        !game.restricted && game.pity != null && game.hardPity
          ? Math.min(1, Math.max(0, game.pity / game.hardPity))
          : null;

      builtNodes.push({
        id: nodeId,
        kind: 'game',
        label: game.name,
        shortLabel: short,
        subtitle: 'Cross-ecosystem game dossier',
        x: pos.x,
        y: pos.y,
        radius: 19,
        color: game.accent,
        restricted: game.restricted,
        href: `/games/${game.slug}`,
        secondaryHref: safeHref(game.mapUrl),
        secondaryLabel: 'Open map',
        pityRatio,
        metrics: [
          { label: 'Playtime', value: formatHoursCompact(game.playtime) },
          {
            label: 'Pulls',
            value: game.restricted
              ? 'Restricted'
              : game.pulls != null
                ? game.pulls.toLocaleString()
                : '—',
            sensitive: !game.restricted,
          },
          {
            label: 'Pity',
            value: game.restricted
              ? '—'
              : game.pity != null
                ? `${game.pity}/${game.hardPity}`
                : '—',
            sensitive: !game.restricted,
          },
          { label: 'Guides', value: String(game.guides) },
        ],
      });
      nodeIds.add(nodeId);

      if (game.mapUrl) {
        mapUrlToGameNode.set(normalizeUrlForMatch(game.mapUrl), nodeId);
      }

      const linksTo: Array<{ appId: AppId; enabled: boolean }> = [
        { appId: 'tracker', enabled: game.hasTracker },
        { appId: 'chronicle', enabled: game.hasChronicle },
        { appId: 'archive', enabled: game.hasArchive },
        { appId: 'codex', enabled: game.hasCodex },
      ];

      for (const link of linksTo) {
        const target = `app:${link.appId}`;
        if (link.enabled && nodeIds.has(target)) {
          builtEdges.push({
            id: `edge:${target}-${nodeId}`,
            from: target,
            to: nodeId,
            color: getAppAccentVar(link.appId),
            kind: 'link',
          });
        }
      }
    });

    // 4. Satellite Nodes on Outer Ring
    const satellites: CustomLink[] = links.length > 0 ? links : overview?.satellites ?? [];
    satellites.slice(0, 6).forEach((sat, idx) => {
      const count = Math.min(satellites.length, 6) || 1;
      const angle = 24 + (idx * 360) / count;
      const pos = polar(CX, CY, SAT_RING, angle);
      const nodeId = `sat:${sat.id}`;
      const color = resolveAccentColor(sat.accent, 'var(--app-satellite)');

      builtNodes.push({
        id: nodeId,
        kind: 'satellite',
        label: sat.name,
        shortLabel: sat.name.length > 14 ? `${sat.name.slice(0, 12)}…` : sat.name,
        subtitle: sat.description || sat.category || 'Satellite link',
        x: pos.x,
        y: pos.y,
        radius: 13,
        color,
        href: safeHref(sat.url),
        external: true,
        metrics: [
          { label: 'Category', value: sat.category || 'Utility' },
          { label: 'Orbit', value: 'Satellite' },
        ],
      });

      const matchedGameId = mapUrlToGameNode.get(normalizeUrlForMatch(sat.url));
      const spHeuristic =
        !matchedGameId && /silver\s*palace|\bsp\b/i.test(sat.name)
          ? builtNodes.find((n) => n.kind === 'game' && /silver/i.test(n.id))?.id
          : undefined;
      const targetId = matchedGameId ?? spHeuristic ?? 'hub:nexus';

      builtEdges.push({
        id: `edge:${targetId}-${nodeId}`,
        from: targetId,
        to: nodeId,
        color,
        kind: 'satellite',
      });
    });

    return { nodes: builtNodes, edges: builtEdges };
  }, [overview, games, links, ecosystem]);

  const activeId = hoveredId ?? selectedId;

  const { activeNode, connectedIds, connectedNodes } = useMemo(() => {
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const focusNode = nodeMap.get(selectedId) ?? nodes[0];
    const adj = new Set<string>([activeId]);
    const selectedAdj = new Set<string>();

    for (const edge of edges) {
      if (edge.from === activeId) adj.add(edge.to);
      if (edge.to === activeId) adj.add(edge.from);
      if (edge.from === focusNode?.id) selectedAdj.add(edge.to);
      if (edge.to === focusNode?.id) selectedAdj.add(edge.from);
    }

    const neighbors = Array.from(selectedAdj)
      .map((id) => nodeMap.get(id))
      .filter((n): n is ConstellationNode => Boolean(n));

    return {
      activeNode: focusNode,
      connectedIds: adj,
      connectedNodes: neighbors,
    };
  }, [nodes, edges, activeId, selectedId]);

  const clampZoom = (next: number) => Math.min(1.6, Math.max(0.75, Math.round(next * 100) / 100));

  const viewWidth = Math.round(1000 / zoom);
  const viewHeight = Math.round(660 / zoom);
  const viewX = Math.round(CX - viewWidth / 2);
  const viewY = Math.round(CY - viewHeight / 2);

  return (
    <div
      className={`nexus-surface overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_320px] ${
        compact ? 'min-h-[460px]' : 'min-h-[560px] lg:min-h-[620px]'
      } ${className}`}
    >
      {/* Interactive SVG Stage */}
      <div className="relative flex flex-col bg-[var(--surface-well)]/55 nexus-backdrop-grid min-h-[380px] lg:min-h-0">
        {/* Top Overlay Bar */}
        <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-[var(--nx-radius-pill)] border border-[var(--border)] bg-[var(--surface)]/88 backdrop-blur-sm px-3 py-1 text-xs text-[var(--text-secondary)]">
            <Compass size={13} className="text-[var(--accent)]" aria-hidden="true" />
            <span className="font-medium text-[var(--text)]">Orbital map</span>
            <span className="hidden sm:inline text-[var(--muted)] nexus-tabular">
              {nodes.length} nodes
            </span>
          </div>

          <div className="pointer-events-auto inline-flex items-center gap-1 rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-sm p-1">
            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z - 0.15))}
              aria-label="Zoom out"
              className="flex h-7 w-7 items-center justify-center rounded-[var(--nx-radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              <Minus size={14} />
            </button>
            <span className="px-1.5 font-[var(--font-mono)] nexus-tabular text-[11px] text-[var(--muted)] min-w-[40px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z + 0.15))}
              aria-label="Zoom in"
              className="flex h-7 w-7 items-center justify-center rounded-[var(--nx-radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              <Plus size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setSelectedId('hub:nexus');
              }}
              aria-label="Reset constellation view"
              title="Reset view"
              className="flex h-7 w-7 items-center justify-center rounded-[var(--nx-radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] ml-0.5 nexus-hairline"
            >
              <LocateFixed size={13} />
            </button>
          </div>
        </div>

        {/* SVG Canvas */}
        <svg
          viewBox={`${viewX} ${viewY} ${viewWidth} ${viewHeight}`}
          className="w-full h-full flex-1 select-none"
          role="group"
          aria-label="Interactive Aether Nexus constellation map"
        >
          <defs>
            <radialGradient id="nexus-core-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
              <stop offset="65%" stopColor="var(--accent)" stopOpacity="0.06" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle crosshairs */}
          <line
            x1={CX - 340}
            y1={CY}
            x2={CX + 340}
            y2={CY}
            stroke="var(--constellation-edge)"
            strokeWidth="1"
            opacity="0.45"
          />
          <line
            x1={CX}
            y1={CY - 310}
            x2={CX}
            y2={CY + 310}
            stroke="var(--constellation-edge)"
            strokeWidth="1"
            opacity="0.45"
          />

          {/* Orbital Rings */}
          <circle
            cx={CX}
            cy={CY}
            r={APP_RING}
            fill="none"
            stroke="var(--constellation-ring)"
            strokeWidth="1"
          />
          <circle
            cx={CX}
            cy={CY}
            r={GAME_RING}
            fill="none"
            stroke="var(--constellation-ring)"
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          <circle
            cx={CX}
            cy={CY}
            r={SAT_RING}
            fill="none"
            stroke="var(--constellation-ring)"
            strokeWidth="1"
            strokeDasharray="2 7"
            opacity="0.7"
          />

          {/* Core Glow Halo */}
          <circle cx={CX} cy={CY} r={88} fill="url(#nexus-core-glow)" />

          {/* Edges */}
          <g aria-hidden="true">
            {edges.map((edge) => {
              const fromNode = nodes.find((n) => n.id === edge.from);
              const toNode = nodes.find((n) => n.id === edge.to);
              if (!fromNode || !toNode) return null;

              const isHighlighted = edge.from === activeId || edge.to === activeId;
              const strokeOpacity = isHighlighted ? 0.92 : edge.kind === 'primary' ? 0.45 : 0.24;
              const strokeWidth = isHighlighted
                ? edge.kind === 'primary'
                  ? 2.2
                  : 1.8
                : edge.kind === 'primary'
                  ? 1.3
                  : 1;

              return (
                <line
                  key={edge.id}
                  x1={fromNode.x}
                  y1={fromNode.y}
                  x2={toNode.x}
                  y2={toNode.y}
                  stroke={isHighlighted ? edge.color : 'var(--constellation-edge)'}
                  strokeWidth={strokeWidth}
                  strokeOpacity={strokeOpacity}
                  strokeDasharray={edge.kind === 'satellite' ? '4 4' : undefined}
                  style={{ transition: 'stroke-opacity 180ms ease, stroke-width 180ms ease' }}
                />
              );
            })}
          </g>

          {/* Nodes */}
          <g>
            {nodes.map((node) => {
              const isSelected = node.id === selectedId;
              const isConnected = connectedIds.has(node.id);
              const isDimmed = !isConnected && Boolean(hoveredId);

              const labelY = node.y + node.radius + (node.kind === 'hub' ? 20 : 16);

              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.label} (${node.kind})`}
                  aria-pressed={isSelected}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={() => setSelectedId(node.id)}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(node.id)}
                  onBlur={() => setHoveredId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(node.id);
                    } else if (e.key === 'Escape') {
                      setSelectedId('hub:nexus');
                    }
                  }}
                  style={{
                    cursor: 'pointer',
                    opacity: isDimmed ? 0.36 : 1,
                    transition: 'opacity 180ms ease',
                  }}
                  className="focus:outline-none"
                >
                  {/* Selection Halo */}
                  {(isSelected || hoveredId === node.id) && (
                    <circle
                      r={node.radius + 7}
                      fill="none"
                      stroke={node.color}
                      strokeWidth="1.4"
                      strokeOpacity={isSelected ? 0.85 : 0.45}
                      strokeDasharray={isSelected ? undefined : '3 3'}
                    />
                  )}

                  {/* Node Surface */}
                  <circle
                    r={node.radius}
                    fill="var(--constellation-node-bg)"
                    stroke={isSelected || hoveredId === node.id ? node.color : 'var(--border-strong)'}
                    strokeWidth={node.kind === 'hub' ? 2 : 1.4}
                  />

                  {/* Inner Core Geometry */}
                  {node.kind === 'hub' ? (
                    <>
                      <polygon
                        points="0,-16 16,0 0,16 -16,0"
                        fill="var(--accent-soft)"
                        stroke="var(--accent)"
                        strokeWidth="1.5"
                      />
                      <circle r="4.5" fill="var(--text)" />
                    </>
                  ) : node.kind === 'app' ? (
                    <>
                      <circle r={node.radius - 7} fill={node.color} fillOpacity="0.16" />
                      <circle r="5" fill={node.color} />
                    </>
                  ) : node.kind === 'game' ? (
                    <>
                      <circle r={node.radius - 5} fill={node.color} fillOpacity="0.14" />
                      <rect
                        x="-4.5"
                        y="-4.5"
                        width="9"
                        height="9"
                        rx="2"
                        transform="rotate(45)"
                        fill={node.color}
                      />
                    </>
                  ) : (
                    <circle r="4" fill={node.color} />
                  )}

                  {/* Label Pill */}
                  <text
                    y={labelY - node.y}
                    textAnchor="middle"
                    fill="var(--text)"
                    fontSize={node.kind === 'hub' ? '13' : node.kind === 'app' ? '12' : '11'}
                    fontWeight={isSelected || node.kind === 'hub' || node.kind === 'app' ? '600' : '500'}
                    fontFamily="var(--font-sans)"
                  >
                    {node.shortLabel}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Bottom Legend */}
        <div className="hidden sm:flex items-center justify-between gap-4 px-4 py-2.5 nexus-hairline-t bg-[var(--surface)]/75 text-[11px] text-[var(--muted)]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--app-codex)]" aria-hidden="true" />
              Core app
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rotate-45 rounded-[1px] bg-[var(--gold)]"
                aria-hidden="true"
              />
              Linked game
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full bg-[var(--app-satellite)]"
                aria-hidden="true"
              />
              Satellite
            </span>
          </div>
          <span>Click any node to inspect connections</span>
        </div>
      </div>

      {/* Inspector Drawer */}
      <aside
        aria-label="Selected node inspector"
        className="flex flex-col justify-between bg-[var(--surface)] p-5 nexus-hairline-t lg:border-t-0 lg:nexus-hairline-l"
      >
        {activeNode ? (
          <>
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: activeNode.color }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-[var(--muted)] capitalize">
                    {activeNode.kind === 'hub'
                      ? 'Central hub'
                      : activeNode.kind === 'app'
                        ? 'Core application'
                        : activeNode.kind}
                  </span>
                </div>
                {activeNode.id !== 'hub:nexus' && (
                  <button
                    type="button"
                    onClick={() => setSelectedId('hub:nexus')}
                    aria-label="Reset inspector to hub"
                    className="flex h-6 w-6 items-center justify-center rounded-[var(--nx-radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <h3 className="mt-2.5 text-lg font-semibold text-[var(--text)] leading-snug">
                {activeNode.label}
              </h3>
              <p className="mt-1 text-xs text-[var(--muted)] leading-relaxed">
                {activeNode.subtitle}
              </p>

              {(activeNode.source || activeNode.restricted) && (
                <div className="mt-3">
                  <StatusBadge source={activeNode.source} restricted={activeNode.restricted} />
                </div>
              )}

              {/* Metrics */}
              {activeNode.metrics.length > 0 && (
                <dl className="mt-5 grid grid-cols-2 gap-2.5">
                  {activeNode.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] px-3 py-2.5"
                    >
                      <dt className="text-[11px] text-[var(--muted)] truncate">{m.label}</dt>
                      <dd
                        className="mt-0.5 font-[var(--font-mono)] nexus-tabular text-sm font-semibold text-[var(--text)] truncate"
                        data-privacy={m.sensitive ? 'blur' : undefined}
                      >
                        {m.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {/* Pity progress gauge if game */}
              {activeNode.pityRatio != null && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] text-[var(--muted)] mb-1.5">
                    <span>Pity progress</span>
                    <span className="font-[var(--font-mono)] nexus-tabular">
                      {Math.round(activeNode.pityRatio * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--surface-well)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.round(activeNode.pityRatio * 100)}%`,
                        backgroundColor:
                          activeNode.pityRatio >= 0.8 ? 'var(--gold)' : activeNode.color,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Connected Nodes */}
              {connectedNodes.length > 0 && (
                <div className="mt-5 pt-4 nexus-hairline-t">
                  <p className="text-xs font-medium text-[var(--muted)] mb-2">
                    Connected ({connectedNodes.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {connectedNodes.map((neighbor) => (
                      <button
                        key={neighbor.id}
                        type="button"
                        onClick={() => setSelectedId(neighbor.id)}
                        className="inline-flex items-center gap-1.5 rounded-[var(--nx-radius-pill)] border border-[var(--border)] bg-[var(--surface-well)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)] transition-colors"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: neighbor.color }}
                          aria-hidden="true"
                        />
                        <span>{neighbor.shortLabel}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Primary Jump Actions */}
            <div className="mt-6 pt-4 nexus-hairline-t flex flex-col gap-2">
              {activeNode.href &&
                (activeNode.external ? (
                  <a
                    href={activeNode.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="nexus-btn-primary w-full"
                  >
                    <span>Open {activeNode.shortLabel}</span>
                    <ExternalLink size={15} aria-hidden="true" />
                  </a>
                ) : (
                  <Link to={activeNode.href} className="nexus-btn-primary w-full">
                    <span>
                      {activeNode.kind === 'game'
                        ? 'Open dossier'
                        : activeNode.kind === 'hub'
                          ? 'Inspect status'
                          : `Open in Nexus`}
                    </span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                ))}

              {activeNode.secondaryHref && (
                <a
                  href={activeNode.secondaryHref}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="nexus-btn-secondary w-full"
                >
                  <span>{activeNode.secondaryLabel || 'Open link'}</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          </>
        ) : null}
      </aside>
    </div>
  );
}
