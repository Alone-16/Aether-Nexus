import type { DataSource } from '@shared/types';

export interface StatusBadgeProps {
  source?: DataSource;
  restricted?: boolean;
  label?: string;
  tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  className?: string;
}

const TONE_STYLES: Record<NonNullable<StatusBadgeProps['tone']>, { dot: string; text: string; bg: string }> = {
  success: { dot: 'var(--success)', text: 'var(--success)', bg: 'var(--success-soft)' },
  warning: { dot: 'var(--warning)', text: 'var(--warning)', bg: 'var(--warning-soft)' },
  danger: { dot: 'var(--danger)', text: 'var(--danger)', bg: 'var(--danger-soft)' },
  info: { dot: 'var(--info)', text: 'var(--info)', bg: 'var(--info-soft)' },
  neutral: { dot: 'var(--muted)', text: 'var(--muted)', bg: 'var(--surface-well)' },
};

export function StatusBadge({
  source,
  restricted = false,
  label,
  tone,
  className = '',
}: StatusBadgeProps) {
  let resolvedTone: NonNullable<StatusBadgeProps['tone']> = tone ?? 'neutral';
  let resolvedLabel = label ?? '';

  if (restricted) {
    resolvedTone = 'warning';
    resolvedLabel = label ?? 'Owner only';
  } else if (source && !label) {
    if (source === 'd1') {
      resolvedTone = 'success';
      resolvedLabel = 'Live';
    } else if (source === 'sample') {
      resolvedTone = 'warning';
      resolvedLabel = 'Sample';
    } else {
      resolvedTone = 'neutral';
      resolvedLabel = 'Unlinked';
    }
  } else if (source && !tone) {
    resolvedTone = source === 'd1' ? 'success' : source === 'sample' ? 'warning' : 'neutral';
  }

  const style = TONE_STYLES[resolvedTone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--nx-radius-pill)] border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap ${className}`}
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: style.dot }}
        aria-hidden="true"
      />
      <span>{resolvedLabel}</span>
    </span>
  );
}
