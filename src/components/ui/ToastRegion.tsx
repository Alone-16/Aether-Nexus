import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useNexus, type ToastTone } from '@/context/NexusContext';

const TONE_META: Record<ToastTone, { color: string; icon: typeof Info }> = {
  info: { color: 'var(--info)', icon: Info },
  success: { color: 'var(--success)', icon: CheckCircle2 },
  warning: { color: 'var(--warning)', icon: AlertTriangle },
  danger: { color: 'var(--danger)', icon: XCircle },
};

export function ToastRegion() {
  const { toasts, dismissToast } = useNexus();

  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 bottom-20 md:bottom-5 z-[var(--z-toast)] flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))]"
    >
      {toasts.map((toast) => {
        const meta = TONE_META[toast.tone];
        const Icon = meta.icon;
        return (
          <div
            key={toast.id}
            className="nexus-popover nexus-animate-in pointer-events-auto flex items-start gap-3 px-3.5 py-3"
          >
            <Icon
              size={18}
              className="mt-0.5 shrink-0"
              style={{ color: meta.color }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--text)] leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[var(--muted)] leading-snug truncate">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="nexus-btn-ghost -m-1.5 min-h-[32px] min-w-[32px] p-1 text-[var(--muted)] hover:text-[var(--text)]"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
