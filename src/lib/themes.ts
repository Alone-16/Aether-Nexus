import type { ThemeId } from '@shared/types';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  mode: 'dark' | 'light';
  swatches: [string, string, string, string];
  description: string;
}

export const DEFAULT_THEME_ID: ThemeId = 'obsidian';

export const THEMES: ThemeMeta[] = [
  {
    id: 'obsidian',
    name: 'Obsidian',
    mode: 'dark',
    swatches: ['#0b1017', '#111824', '#38bdf8', '#f5b942'],
    description: 'Deep observatory slate with cool cyan telemetry and warm gold accents.',
  },
  {
    id: 'midnight-galaxy',
    name: 'Midnight Galaxy',
    mode: 'dark',
    swatches: ['#0f0c1a', '#171327', '#a892e3', '#ecc468'],
    description: 'Deep indigo cosmos palette with soft violet instrumentation.',
  },
  {
    id: 'arctic-frost',
    name: 'Arctic Frost',
    mode: 'light',
    swatches: ['#f4f7fb', '#ffffff', '#2f5d96', '#8f5d00'],
    description: 'Crisp alabaster light surface paired with high-contrast steel blue ink.',
  },
  {
    id: 'ocean-depths',
    name: 'Ocean Depths',
    mode: 'dark',
    swatches: ['#0d1621', '#14202e', '#4bc1c1', '#e9c162'],
    description: 'Maritime navy deck illuminated by calm seafoam teal readouts.',
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    mode: 'dark',
    swatches: ['#15110e', '#1f1916', '#f2b22e', '#ec8286'],
    description: 'Warm graphite housing with amber-bronze dials and soft rose highlights.',
  },
  {
    id: 'modern-minimalist',
    name: 'Modern Minimalist',
    mode: 'light',
    swatches: ['#f6f7f8', '#ffffff', '#2d3b47', '#8a5a04'],
    description: 'Clean monochrome architectural paper for maximum daytime legibility.',
  },
];

export const THEME_MAP: Record<ThemeId, ThemeMeta> = THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<ThemeId, ThemeMeta>,
);

export function isValidThemeId(value: string | null | undefined): value is ThemeId {
  return Boolean(value && value in THEME_MAP);
}

export function getThemeMeta(id: ThemeId): ThemeMeta {
  return THEME_MAP[id] ?? THEME_MAP[DEFAULT_THEME_ID];
}
