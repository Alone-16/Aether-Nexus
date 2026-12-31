import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Pin, Plus, Trash2 } from 'lucide-react';
import type { AppId, PinItem } from '@shared/types';
import { useNexus } from '@/context/NexusContext';
import { getAppAccentVar, getAppLabel, isExternalHref, safeHref } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';

export interface PinnedStripProps {
  pins: PinItem[];
  className?: string;
}

const APP_OPTIONS: Array<{ value: AppId; label: string }> = [
  { value: 'nexus', label: 'Nexus' },
  { value: 'archive', label: 'Archive' },
  { value: 'codex', label: 'Codex' },
  { value: 'chronicle', label: 'Chronicle' },
  { value: 'tracker', label: 'Tracker' },
  { value: 'satellite', label: 'Satellite' },
];

export function PinnedStrip({ pins, className = '' }: PinnedStripProps) {
  const { addPin, removePin, pushToast } = useNexus();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [href, setHref] = useState('');
  const [appId, setAppId] = useState<AppId>('archive');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setTitle('');
    setSubtitle('');
    setHref('');
    setAppId('archive');
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedTitle = title.trim();
    const cleanedHref = safeHref(href);

    if (!trimmedTitle) {
      setFormError('Enter a label for the pin.');
      return;
    }
    if (!cleanedHref) {
      setFormError('Enter a valid URL (https://...) or internal route (/games/endfield).');
      return;
    }

    setSaving(true);
    try {
      await addPin({
        title: trimmedTitle,
        subtitle: subtitle.trim() || null,
        href: cleanedHref,
        app_id: appId,
      });
      resetForm();
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save pin.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (pin: PinItem) => {
    try {
      await removePin(pin.id);
    } catch (err) {
      pushToast('Could not remove pin', {
        description: err instanceof Error ? err.message : undefined,
        tone: 'danger',
      });
    }
  };

  return (
    <section className={className} aria-label="Pinned shortcuts">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <Pin size={15} className="text-[var(--gold)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--text)]">Pinned</h2>
          <span className="font-[var(--font-mono)] nexus-tabular text-xs text-[var(--muted)]">
            {pins.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="nexus-btn-secondary min-h-[34px] px-3 text-xs"
        >
          <Plus size={14} aria-hidden="true" />
          Pin item
        </button>
      </div>

      {pins.length === 0 ? (
        <div className="nexus-surface px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--muted)]">
            Keep your most-opened guides, banners, or maps one click away.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="text-xs font-medium text-[var(--accent)] hover:underline"
          >
            Add your first pin
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {pins.map((pin) => {
            const validHref = safeHref(pin.href) ?? '#';
            const external = isExternalHref(validHref);
            const accent = getAppAccentVar(pin.app_id);

            const inner = (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: accent }}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium text-[var(--text)] truncate">
                    {pin.title}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--muted)] truncate">
                  {pin.subtitle || getAppLabel(pin.app_id)}
                </p>
              </div>
            );

            return (
              <div
                key={pin.id}
                className="group nexus-surface-interactive flex items-center gap-2 px-3.5 py-3 min-w-0"
              >
                {external ? (
                  <a
                    href={validHref}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center gap-2 min-w-0 flex-1"
                  >
                    {inner}
                    <ExternalLink size={13} className="text-[var(--muted)] shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <Link to={validHref} className="flex items-center gap-2 min-w-0 flex-1">
                    {inner}
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => handleRemove(pin)}
                  aria-label={`Unpin ${pin.title}`}
                  title="Remove pin"
                  className="opacity-70 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 transition-opacity flex h-7 w-7 items-center justify-center rounded-[var(--nx-radius-sm)] text-[var(--muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] shrink-0"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setFormError(null);
        }}
        title="Pin an item"
        description="Save a quick jump link to the top of your command deck."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p
              role="alert"
              className="rounded-[var(--nx-radius-md)] border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--text)]"
            >
              {formError}
            </p>
          )}

          <div>
            <label htmlFor="pin-title" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Title
            </label>
            <input
              id="pin-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Silver Palace Interactive Map"
              className="nexus-input"
            />
          </div>

          <div>
            <label htmlFor="pin-href" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              URL or route
            </label>
            <input
              id="pin-href"
              type="text"
              required
              value={href}
              onChange={(e) => setHref(e.target.value)}
              placeholder="/games/silver-palace or https://..."
              className="nexus-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pin-app" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Source app
              </label>
              <select
                id="pin-app"
                value={appId}
                onChange={(e) => setAppId(e.target.value as AppId)}
                className="nexus-input"
              >
                {APP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pin-subtitle" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Note <span className="text-[var(--muted)]">(optional)</span>
              </label>
              <input
                id="pin-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Boss routes & chests"
                className="nexus-input"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="nexus-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="nexus-btn-primary">
              {saving ? 'Saving...' : 'Save pin'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
