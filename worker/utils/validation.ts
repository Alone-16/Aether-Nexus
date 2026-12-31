import type { AppId, ThemeId, ViewMode } from '@shared/types';

export const VALID_THEMES: readonly ThemeId[] = [
  'obsidian',
  'midnight-galaxy',
  'arctic-frost',
  'ocean-depths',
  'golden-hour',
  'modern-minimalist',
];

export const VALID_VIEW_MODES: readonly ViewMode[] = ['deck', 'constellation'];

export const VALID_APP_IDS: readonly AppId[] = [
  'nexus',
  'codex',
  'archive',
  'chronicle',
  'tracker',
  'satellite',
];

export function sanitizeString(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function sanitizeNullableString(value: unknown, maxLen = 500): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function normalizeSlugOrAlias(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '');
}

export function isValidUrl(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith('/')) return !raw.startsWith('//');
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidTheme(value: unknown): value is ThemeId {
  return typeof value === 'string' && VALID_THEMES.includes(value as ThemeId);
}

export function isValidViewMode(value: unknown): value is ViewMode {
  return typeof value === 'string' && VALID_VIEW_MODES.includes(value as ViewMode);
}

export function isValidAppId(value: unknown): value is AppId {
  return typeof value === 'string' && VALID_APP_IDS.includes(value as AppId);
}

export function toBool(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === '1' || lower === 'true') return true;
    if (lower === '0' || lower === 'false') return false;
  }
  return fallback;
}

export function toSafeInt(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n)) return Math.trunc(n);
  }
  return fallback;
}
