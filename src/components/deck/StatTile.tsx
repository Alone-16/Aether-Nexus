import type { LucideIcon } from 'lucide-react';

export interface StatTileProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: LucideIcon;
  accentColor?: string;
  sensitive?: boolean;
  className?: string;
}

export function StatTile({
  label,
  value,
  sublabel,
  icon: Icon,
  accentColor = 'var(--accent)',
  sensitive = false,
  className = '',
}: StatTileProps) {
  return (
    <div className={`nexus-surface px-4 py-3.5 flex flex-col justify-between gap-2 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--muted)] truncate">{label}</span>
        {Icon && (
          <Icon
            size={15}
            className="shrink-0"
            style={{ color: accentColor }}
            aria-hidden="true"
          />
        )}
      </div>
      <div>
        <p
          className="font-[var(--font-mono)] nexus-tabular text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text)] leading-none"
          data-privacy={sensitive ? 'blur' : undefined}
        >
          {value}
        </p>
        {sublabel && (
          <p className="mt-1.5 text-xs text-[var(--muted)] truncate">{sublabel}</p>
        )}
      </div>
    </div>
  );
}
