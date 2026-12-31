import type { AppId } from '@shared/types';

/**
 * Formats seconds into compact playtime like "142h 30m", "45m", or "0m".
 */
export function formatPlaytime(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) {
    return '0m';
  }
  const totalMinutes = Math.floor(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/**
 * Formats seconds into hours with optional decimal for tight stat readouts.
 */
export function formatHoursCompact(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return '0h';
  const hours = seconds / 3600;
  if (hours >= 100) return `${Math.round(hours)}h`;
  if (hours >= 1) return `${hours.toFixed(1).replace(/\.0$/, '')}h`;
  return `${Math.max(1, Math.round(seconds / 60))}m`;
}

/**
 * Converts a timestamp (seconds, ms, or ISO string) into epoch milliseconds.
 */
export function toEpochMs(input: number | string | null | undefined): number | null {
  if (input == null) return null;
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input <= 0) return null;
    return input < 1_000_000_000_000 ? input * 1000 : input;
  }
  const parsed = Date.parse(input);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Formats a timestamp as a concise relative string ("just now", "12m ago", "in 3h", "2d ago").
 */
export function formatRelativeTime(input: number | string | null | undefined): string {
  const ms = toEpochMs(input);
  if (ms == null) return 'Never';
  const diffMs = ms - Date.now();
  const absSec = Math.round(Math.abs(diffMs) / 1000);
  const future = diffMs > 0;

  if (absSec < 45) return future ? 'in a moment' : 'Just now';

  const absMin = Math.round(absSec / 60);
  if (absMin < 60) return future ? `in ${absMin}m` : `${absMin}m ago`;

  const absHr = Math.round(absMin / 60);
  if (absHr < 24) return future ? `in ${absHr}h` : `${absHr}h ago`;

  const absDays = Math.round(absHr / 24);
  if (absDays < 30) return future ? `in ${absDays}d` : `${absDays}d ago`;

  return formatShortDate(ms);
}

/**
 * Formats a date as "May 14" (or "May 14, 2027" if another year).
 */
export function formatShortDate(input: number | string | null | undefined): string {
  const ms = toEpochMs(input);
  if (ms == null) return '—';
  const date = new Date(ms);
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/**
 * Formats a date as "Thu, May 14".
 */
export function formatDayHeading(input: number | string | null | undefined): string {
  const ms = toEpochMs(input);
  if (ms == null) return 'Unknown date';
  const date = new Date(ms);
  const today = startOfDay(new Date());
  const target = startOfDay(date);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Formats clock time like "14:30" or "2:30 PM" based on locale.
 */
export function formatTime(input: number | string | null | undefined): string {
  const ms = toEpochMs(input);
  if (ms == null) return '';
  return new Date(ms).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Formats date + time concisely for telemetry/status timestamps.
 */
export function formatDateTime(input: number | string | null | undefined): string {
  const ms = toEpochMs(input);
  if (ms == null) return '—';
  return `${formatShortDate(ms)}, ${formatTime(ms)}`;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Ensures a URL is safe to navigate to (http, https, or relative path).
 */
export function safeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isExternalHref(href: string | null | undefined): boolean {
  if (!href) return false;
  return /^https?:\/\//i.test(href.trim());
}

/**
 * Maps an AppId or accent key to its CSS variable token.
 */
export function getAppAccentVar(appId: AppId | string | null | undefined): string {
  switch (appId) {
    case 'codex':
      return 'var(--app-codex)';
    case 'archive':
      return 'var(--app-archive)';
    case 'chronicle':
      return 'var(--app-chronicle)';
    case 'tracker':
      return 'var(--app-tracker)';
    case 'satellite':
      return 'var(--app-satellite)';
    case 'nexus':
    default:
      return 'var(--accent)';
  }
}

/**
 * Resolves a seed accent name (e.g. "cyan", "amber", "violet", "emerald"),
 * CSS custom property ("--app-codex"), or valid CSS color to a theme-aware value.
 */
export function resolveAccentColor(accent: string | null | undefined, fallback = 'var(--accent)'): string {
  if (!accent) return fallback;
  const trimmed = accent.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('var(') || trimmed.startsWith('#') || trimmed.startsWith('rgb') || trimmed.startsWith('hsl')) {
    return trimmed;
  }
  if (trimmed.startsWith('--')) {
    return `var(${trimmed})`;
  }
  switch (trimmed.toLowerCase()) {
    case 'cyan':
    case 'sky':
    case 'teal':
      return 'var(--app-satellite)';
    case 'blue':
    case 'indigo':
      return 'var(--app-codex)';
    case 'emerald':
    case 'green':
      return 'var(--app-archive)';
    case 'violet':
    case 'purple':
      return 'var(--app-chronicle)';
    case 'amber':
    case 'gold':
    case 'yellow':
    case 'orange':
      return 'var(--app-tracker)';
    case 'rose':
    case 'red':
    case 'crimson':
      return 'var(--danger)';
    case 'slate':
    case 'gray':
    case 'neutral':
      return 'var(--muted)';
    default:
      return fallback;
  }
}

/**
 * Extracts a friendly display label for an AppId.
 */
export function getAppLabel(appId: AppId | string): string {
  switch (appId) {
    case 'codex':
      return 'Codex';
    case 'archive':
      return 'Archive';
    case 'chronicle':
      return 'Chronicle';
    case 'tracker':
      return 'Tracker';
    case 'satellite':
      return 'Satellite';
    case 'nexus':
      return 'Nexus';
    default:
      return appId;
  }
}

/**
 * Formats a compact greeting based on the current hour.
 */
export function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 5) return 'Quiet night';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Formats a compact number with locale separators.
 */
export function formatNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString();
}
