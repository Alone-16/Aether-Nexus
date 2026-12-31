import { useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  Code2,
  Compass,
  Copy,
  ExternalLink,
  EyeOff,
  Gamepad2,
  Globe,
  Laptop,
  LayoutGrid,
  Palette,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CustomLink, GameLink, ThemeId } from '@shared/types';
import { useNexus } from '@/context/NexusContext';
import { useTheme } from '@/context/ThemeContext';
import { THEMES } from '@/lib/themes';
import { safeHref } from '@/lib/format';
import { EmptyState } from '@/components/deck/EmptyState';
import { Modal } from '@/components/ui/Modal';

type SettingsTab = 'appearance' | 'links' | 'aliases' | 'embed';

const TAB_ITEMS: Array<{ id: SettingsTab; label: string; icon: typeof Palette }> = [
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'links', label: 'Links & Satellites', icon: Globe },
  { id: 'aliases', label: 'Game Aliases', icon: Gamepad2 },
  { id: 'embed', label: 'Switcher Embed', icon: Code2 },
];

const ACCENT_PRESETS: Array<{ value: string; label: string; cssVar: string }> = [
  { value: 'cyan', label: 'Cyan', cssVar: 'var(--accent)' },
  { value: 'amber', label: 'Amber', cssVar: 'var(--gold)' },
  { value: 'violet', label: 'Violet', cssVar: 'var(--app-codex)' },
  { value: 'emerald', label: 'Emerald', cssVar: 'var(--app-chronicle)' },
  { value: 'rose', label: 'Rose', cssVar: 'var(--app-tracker)' },
  { value: 'slate', label: 'Slate', cssVar: 'var(--app-satellite)' },
];

function resolveAccentColor(accent: string | null | undefined, fallback = 'var(--accent)'): string {
  if (!accent) return fallback;
  const key = accent.trim().toLowerCase();
  const match = ACCENT_PRESETS.find((p) => p.value === key);
  if (match) return match.cssVar;
  if (key.startsWith('--')) return `var(${key})`;
  if (key.startsWith('var(') || key.startsWith('#') || key.startsWith('rgb') || key.startsWith('hsl')) {
    return accent;
  }
  return fallback;
}

function isValidTab(raw: string | null): raw is SettingsTab {
  return raw === 'appearance' || raw === 'links' || raw === 'aliases' || raw === 'embed';
}

// ── Appearance Tab ──────────────────────────────────────────────────────────

function AppearanceTab() {
  const {
    themeId,
    setTheme,
    privacyBlur,
    setPrivacyBlur,
    showLocalProbes,
    setShowLocalProbes,
  } = useTheme();
  const { defaultView, setDefaultView, pushToast } = useNexus();

  const handleSelectTheme = (id: ThemeId, name: string) => {
    setTheme(id, true);
    pushToast('Theme updated', { description: `Switched to ${name}`, tone: 'success' });
  };

  return (
    <div className="space-y-6">
      {/* Theme Factory Swatches */}
      <section className="nexus-surface p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text)]">Theme</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Switches immediately across every surface and saves to your account preferences.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {THEMES.map((theme) => {
            const active = theme.id === themeId;
            const [bg, surface, accent, secondary] = theme.swatches;

            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectTheme(theme.id, theme.name)}
                className={`group text-left rounded-[var(--nx-radius-lg)] border p-3.5 transition-colors flex flex-col justify-between gap-3 ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface-well)] hover:border-[var(--border-strong)]'
                }`}
              >
                {/* Miniature UI Swatch Preview */}
                <div
                  className="h-20 w-full rounded-[var(--nx-radius-md)] border p-2.5 flex flex-col justify-between overflow-hidden"
                  style={{
                    backgroundColor: bg,
                    borderColor: active ? accent : 'rgba(128, 128, 128, 0.25)',
                  }}
                  aria-hidden="true"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
                      <span className="h-1.5 w-10 rounded-full opacity-75" style={{ backgroundColor: secondary }} />
                    </div>
                    <span className="h-2.5 w-7 rounded-full opacity-80" style={{ backgroundColor: accent }} />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="h-6 rounded-[4px] border" style={{ backgroundColor: surface, borderColor: 'rgba(128,128,128,0.2)' }} />
                    <div className="h-6 rounded-[4px] border col-span-2" style={{ backgroundColor: surface, borderColor: 'rgba(128,128,128,0.2)' }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text)]">{theme.name}</span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-[11px] capitalize text-[var(--muted)]">{theme.mode}</span>
                      {active && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]">
                          <Check size={12} aria-hidden="true" />
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted)] leading-relaxed">{theme.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Default View & Behavior Toggles */}
      <section className="nexus-surface p-5 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[var(--text)]">Preferences</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Configure your default landing view, privacy behavior, and local probes.
          </p>
        </div>

        {/* Default Landing View */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 nexus-hairline-b">
          <div>
            <p className="text-sm font-medium text-[var(--text)]">Default landing view</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Choose whether Home opens on the bento Command Deck or the Constellation hub map.
            </p>
          </div>
          <div className="inline-flex items-center rounded-[var(--nx-radius-md)] border border-[var(--border-strong)] bg-[var(--surface-well)] p-1 shrink-0">
            <button
              type="button"
              aria-pressed={defaultView === 'deck'}
              onClick={() => {
                setDefaultView('deck');
                pushToast('Default view saved', { description: 'Command Deck', tone: 'success' });
              }}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-[var(--nx-radius-sm)] text-xs font-medium transition-colors ${
                defaultView === 'deck'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]'
                  : 'text-[var(--muted)] border border-transparent hover:text-[var(--text)]'
              }`}
            >
              <LayoutGrid size={13} aria-hidden="true" />
              Command Deck
            </button>
            <button
              type="button"
              aria-pressed={defaultView === 'constellation'}
              onClick={() => {
                setDefaultView('constellation');
                pushToast('Default view saved', { description: 'Constellation', tone: 'success' });
              }}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-[var(--nx-radius-sm)] text-xs font-medium transition-colors ${
                defaultView === 'constellation'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]'
                  : 'text-[var(--muted)] border border-transparent hover:text-[var(--text)]'
              }`}
            >
              <Compass size={13} aria-hidden="true" />
              Constellation
            </button>
          </div>
        </div>

        {/* Privacy Blur Toggle */}
        <div className="flex items-start justify-between gap-4 pb-4 nexus-hairline-b">
          <div className="flex items-start gap-3">
            <EyeOff size={16} className="mt-0.5 text-[var(--muted)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">Privacy blur</p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Blur pull counts, pity numbers, and draw names by default. Hover or focus any blurred value to peek.
              </p>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Preview:{' '}
                <span
                  className="font-[var(--font-mono)] nexus-tabular font-semibold text-[var(--gold)]"
                  data-privacy="blur"
                >
                  74 / 80 pity, 1,240 pulls
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={privacyBlur}
            aria-label="Toggle privacy blur"
            onClick={() => setPrivacyBlur(!privacyBlur, true)}
            className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
              privacyBlur
                ? 'border-[var(--accent)] bg-[var(--accent)]'
                : 'border-[var(--border-strong)] bg-[var(--surface-well)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full transition-transform ${
                privacyBlur
                  ? 'translate-x-5 bg-[var(--accent-fg)]'
                  : 'translate-x-1 bg-[var(--muted)]'
              }`}
            />
          </button>
        </div>

        {/* Local Companion Probes Toggle */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Laptop size={16} className="mt-0.5 text-[var(--muted)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">Local PC companion probes</p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                When visiting Status, automatically probe Chronicle Desktop (127.0.0.1:8765) and Tracker Desktop (127.0.0.1:8000).
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showLocalProbes}
            aria-label="Toggle local PC companion probes"
            onClick={() => setShowLocalProbes(!showLocalProbes, true)}
            className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
              showLocalProbes
                ? 'border-[var(--accent)] bg-[var(--accent)]'
                : 'border-[var(--border-strong)] bg-[var(--surface-well)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full transition-transform ${
                showLocalProbes
                  ? 'translate-x-5 bg-[var(--accent-fg)]'
                  : 'translate-x-1 bg-[var(--muted)]'
              }`}
            />
          </button>
        </div>
      </section>
    </div>
  );
}

// ── Custom Links & Satellites Tab ───────────────────────────────────────────

interface LinkFormState {
  name: string;
  url: string;
  description: string;
  category: string;
  accent: string;
  status_url: string;
}

const EMPTY_LINK_FORM: LinkFormState = {
  name: '',
  url: '',
  description: '',
  category: 'Utility',
  accent: 'cyan',
  status_url: '',
};

function LinksTab() {
  const { links, addLink, updateLink, removeLink, pushToast } = useNexus();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomLink | null>(null);
  const [form, setForm] = useState<LinkFormState>(EMPTY_LINK_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_LINK_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (link: CustomLink) => {
    setEditing(link);
    setForm({
      name: link.name,
      url: link.url,
      description: link.description ?? '',
      category: link.category || 'Utility',
      accent: link.accent || 'cyan',
      status_url: link.status_url ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanedUrl = safeHref(form.url);
    if (!form.name.trim()) {
      setFormError('Enter a name for the satellite link.');
      return;
    }
    if (!cleanedUrl || cleanedUrl.startsWith('/')) {
      setFormError('Enter a full http:// or https:// URL.');
      return;
    }
    const cleanedStatus = form.status_url.trim() ? safeHref(form.status_url) : null;
    if (form.status_url.trim() && !cleanedStatus) {
      setFormError('Status URL must be a valid http:// or https:// address.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        url: cleanedUrl,
        description: form.description.trim() || null,
        category: form.category.trim() || 'Utility',
        accent: form.accent,
        status_url: cleanedStatus,
      };
      if (editing) {
        await updateLink(editing.id, payload);
      } else {
        await addLink(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save satellite link.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (link: CustomLink) => {
    setDeletingId(link.id);
    try {
      await removeLink(link.id);
    } catch (err) {
      pushToast('Could not remove link', {
        description: err instanceof Error ? err.message : undefined,
        tone: 'danger',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text)]">Custom links & satellites</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Add maps, bingo boards, telemetry tools, or companion websites to Home, the 9-dot switcher, and Constellation.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="nexus-btn-primary text-xs">
          <Plus size={14} aria-hidden="true" />
          Add link
        </button>
      </div>

      {links.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="No custom links yet"
          description="Add SP Map, Aether Bingo, TPS Telemetry, or any site you want pinned to the ecosystem."
          action={
            <button type="button" onClick={openCreate} className="nexus-btn-primary text-xs">
              Add first link
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {links.map((link) => {
            const href = safeHref(link.url);
            const accent = resolveAccentColor(link.accent, 'var(--app-satellite)');

            return (
              <article key={link.id} className="nexus-surface p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: accent }}
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-[var(--text)] truncate">
                        {link.name}
                      </h3>
                    </div>
                    <span className="nexus-pill shrink-0">{link.category || 'Utility'}</span>
                  </div>

                  <p className="font-[var(--font-mono)] text-xs text-[var(--muted)] truncate">
                    {link.url}
                  </p>

                  {link.description && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {link.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 nexus-hairline-t flex items-center justify-between gap-2">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      Open site
                      <ExternalLink size={11} aria-hidden="true" />
                    </a>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(link)}
                      className="nexus-btn-ghost min-h-[32px] px-2.5 text-xs"
                    >
                      <Pencil size={13} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === link.id}
                      onClick={() => handleDelete(link)}
                      className="inline-flex items-center gap-1 min-h-[32px] rounded-[var(--nx-radius-md)] px-2.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors disabled:opacity-50"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit satellite link' : 'Add satellite link'}
        description="Links show up in Satellites on Home, the 9-dot App Switcher, and the Constellation outer ring."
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="link-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Name
              </label>
              <input
                id="link-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="SP Map"
                className="nexus-input"
              />
            </div>
            <div>
              <label htmlFor="link-category" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Category
              </label>
              <input
                id="link-category"
                type="text"
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                placeholder="Map, Utility, Tool"
                className="nexus-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="link-url" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              URL
            </label>
            <input
              id="link-url"
              type="url"
              required
              value={form.url}
              onChange={(e) => setForm((prev) => ({ ...prev, url: e.target.value }))}
              placeholder="https://silverpalace-map.example.com"
              className="nexus-input"
            />
          </div>

          <div>
            <label htmlFor="link-description" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Description <span className="text-[var(--muted)]">(optional)</span>
            </label>
            <input
              id="link-description"
              type="text"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Interactive district and chest map"
              className="nexus-input"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Accent color
            </span>
            <div className="flex flex-wrap gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const selected = form.accent === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setForm((prev) => ({ ...prev, accent: preset.value }))}
                    className={`inline-flex items-center gap-1.5 rounded-[var(--nx-radius-pill)] border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                        : 'border-[var(--border)] bg-[var(--surface-well)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: preset.cssVar }}
                      aria-hidden="true"
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="link-status-url" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Health check URL <span className="text-[var(--muted)]">(optional)</span>
            </label>
            <input
              id="link-status-url"
              type="url"
              value={form.status_url}
              onChange={(e) => setForm((prev) => ({ ...prev, status_url: e.target.value }))}
              placeholder="https://.../health"
              className="nexus-input"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="nexus-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="nexus-btn-primary">
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add link'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

// ── Game Alias Links Tab ────────────────────────────────────────────────────

interface AliasFormState {
  slug: string;
  display_name: string;
  tracker_game_id: string;
  chronicle_game_name: string;
  archive_section_slug: string;
  codex_query: string;
  map_url: string;
  accent: string;
}

const EMPTY_ALIAS_FORM: AliasFormState = {
  slug: '',
  display_name: '',
  tracker_game_id: '',
  chronicle_game_name: '',
  archive_section_slug: '',
  codex_query: '',
  map_url: '',
  accent: 'cyan',
};

function AliasesTab() {
  const { gameLinks, addGameLink, updateGameLink, removeGameLink, pushToast } = useNexus();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GameLink | null>(null);
  const [form, setForm] = useState<AliasFormState>(EMPTY_ALIAS_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_ALIAS_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (alias: GameLink) => {
    setEditing(alias);
    setForm({
      slug: alias.slug,
      display_name: alias.display_name,
      tracker_game_id: alias.tracker_game_id ?? '',
      chronicle_game_name: alias.chronicle_game_name ?? '',
      archive_section_slug: alias.archive_section_slug ?? '',
      codex_query: alias.codex_query ?? '',
      map_url: alias.map_url ?? '',
      accent: alias.accent || 'cyan',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanedSlug = form.slug.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
    if (!cleanedSlug) {
      setFormError('Enter a URL slug (letters, numbers, hyphens).');
      return;
    }
    if (!form.display_name.trim()) {
      setFormError('Enter a display name.');
      return;
    }
    const cleanedMap = form.map_url.trim() ? safeHref(form.map_url) : null;
    if (form.map_url.trim() && !cleanedMap) {
      setFormError('Map URL must be a valid http:// or https:// address.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        slug: cleanedSlug,
        display_name: form.display_name.trim(),
        tracker_game_id: form.tracker_game_id.trim() || null,
        chronicle_game_name: form.chronicle_game_name.trim() || null,
        archive_section_slug: form.archive_section_slug.trim() || null,
        codex_query: form.codex_query.trim() || null,
        map_url: cleanedMap,
        accent: form.accent,
      };
      if (editing) {
        await updateGameLink(editing.id, payload);
      } else {
        await addGameLink(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save game alias.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (alias: GameLink) => {
    setDeletingId(alias.id);
    try {
      await removeGameLink(alias.id);
    } catch (err) {
      pushToast('Could not remove alias', {
        description: err instanceof Error ? err.message : undefined,
        tone: 'danger',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text)]">Game alias links</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Map each Nexus slug to its exact IDs across Tracker, Chronicle, Archive, Codex, and an interactive map.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="nexus-btn-primary text-xs">
          <Plus size={14} aria-hidden="true" />
          Add alias
        </button>
      </div>

      {gameLinks.length === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title="No game aliases configured"
          description="Create an alias mapping to stitch pulls, playtime, guides, and Codex notes into one Game Dossier."
          action={
            <button type="button" onClick={openCreate} className="nexus-btn-primary text-xs">
              Add first alias
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block nexus-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="nexus-hairline-b text-[11px] font-medium text-[var(--muted)] bg-[var(--surface-well)]/60">
                  <th className="py-3 pl-5 pr-3">Game & slug</th>
                  <th className="py-3 px-3">Tracker ID</th>
                  <th className="py-3 px-3">Chronicle name</th>
                  <th className="py-3 px-3">Archive slug</th>
                  <th className="py-3 px-3">Codex query</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                {gameLinks.map((alias) => {
                  const accent = resolveAccentColor(alias.accent);
                  return (
                    <tr key={alias.id} className="hover:bg-[var(--surface-hover)]/45 transition-colors">
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: accent }}
                            aria-hidden="true"
                          />
                          <div>
                            <p className="text-sm font-medium text-[var(--text)]">
                              {alias.display_name}
                            </p>
                            <p className="font-[var(--font-mono)] text-[11px] text-[var(--muted)]">
                              {alias.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-[var(--font-mono)] text-[var(--text-secondary)]">
                        {alias.tracker_game_id || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-[var(--text-secondary)]">
                        {alias.chronicle_game_name || '—'}
                      </td>
                      <td className="py-3.5 px-3 font-[var(--font-mono)] text-[var(--text-secondary)]">
                        {alias.archive_section_slug || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-[var(--text-secondary)]">
                        {alias.codex_query || '—'}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(alias)}
                            className="nexus-btn-ghost min-h-[30px] px-2 text-xs"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === alias.id}
                            onClick={() => handleDelete(alias)}
                            className="inline-flex items-center min-h-[30px] rounded-[var(--nx-radius-md)] px-2 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile / Tablet Stacked Cards */}
          <div className="lg:hidden space-y-3">
            {gameLinks.map((alias) => {
              const accent = resolveAccentColor(alias.accent);
              return (
                <article key={alias.id} className="nexus-surface p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: accent }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[var(--text)] truncate">
                          {alias.display_name}
                        </h3>
                        <p className="font-[var(--font-mono)] text-xs text-[var(--muted)] truncate">
                          {alias.slug}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(alias)}
                        aria-label={`Edit ${alias.display_name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === alias.id}
                        onClick={() => handleDelete(alias)}
                        aria-label={`Delete ${alias.display_name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-sm)] text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2.5 nexus-hairline-t text-xs">
                    <div>
                      <dt className="text-[11px] text-[var(--muted)]">Tracker</dt>
                      <dd className="font-[var(--font-mono)] text-[var(--text-secondary)] truncate">
                        {alias.tracker_game_id || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--muted)]">Chronicle</dt>
                      <dd className="text-[var(--text-secondary)] truncate">
                        {alias.chronicle_game_name || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--muted)]">Archive</dt>
                      <dd className="font-[var(--font-mono)] text-[var(--text-secondary)] truncate">
                        {alias.archive_section_slug || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--muted)]">Codex</dt>
                      <dd className="text-[var(--text-secondary)] truncate">
                        {alias.codex_query || '—'}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit game alias' : 'Add game alias'}
        description="Connect a single game slug across all four Aether databases."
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="alias-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Display name
              </label>
              <input
                id="alias-name"
                type="text"
                required
                value={form.display_name}
                onChange={(e) => setForm((prev) => ({ ...prev, display_name: e.target.value }))}
                placeholder="Arknights: Endfield"
                className="nexus-input"
              />
            </div>
            <div>
              <label htmlFor="alias-slug" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Nexus slug
              </label>
              <input
                id="alias-slug"
                type="text"
                required
                value={form.slug}
                onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                placeholder="endfield"
                className="nexus-input font-[var(--font-mono)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="alias-tracker" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Tracker game ID
              </label>
              <input
                id="alias-tracker"
                type="text"
                value={form.tracker_game_id}
                onChange={(e) => setForm((prev) => ({ ...prev, tracker_game_id: e.target.value }))}
                placeholder="endfield"
                className="nexus-input font-[var(--font-mono)]"
              />
            </div>
            <div>
              <label htmlFor="alias-chronicle" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Chronicle game name
              </label>
              <input
                id="alias-chronicle"
                type="text"
                value={form.chronicle_game_name}
                onChange={(e) => setForm((prev) => ({ ...prev, chronicle_game_name: e.target.value }))}
                placeholder="Arknights: Endfield"
                className="nexus-input"
              />
            </div>
            <div>
              <label htmlFor="alias-archive" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Archive section slug
              </label>
              <input
                id="alias-archive"
                type="text"
                value={form.archive_section_slug}
                onChange={(e) => setForm((prev) => ({ ...prev, archive_section_slug: e.target.value }))}
                placeholder="arknights-endfield"
                className="nexus-input font-[var(--font-mono)]"
              />
            </div>
            <div>
              <label htmlFor="alias-codex" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Codex search query
              </label>
              <input
                id="alias-codex"
                type="text"
                value={form.codex_query}
                onChange={(e) => setForm((prev) => ({ ...prev, codex_query: e.target.value }))}
                placeholder="Endfield"
                className="nexus-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="alias-map" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Interactive map URL <span className="text-[var(--muted)]">(optional)</span>
            </label>
            <input
              id="alias-map"
              type="url"
              value={form.map_url}
              onChange={(e) => setForm((prev) => ({ ...prev, map_url: e.target.value }))}
              placeholder="https://silverpalace-map.example.com"
              className="nexus-input"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Accent color
            </span>
            <div className="flex flex-wrap gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const selected = form.accent === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setForm((prev) => ({ ...prev, accent: preset.value }))}
                    className={`inline-flex items-center gap-1.5 rounded-[var(--nx-radius-pill)] border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                        : 'border-[var(--border)] bg-[var(--surface-well)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: preset.cssVar }}
                      aria-hidden="true"
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="nexus-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="nexus-btn-primary">
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add alias'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

// ── Ecosystem Switcher Embed Tab ────────────────────────────────────────────

function EmbedTab() {
  const { ecosystem, pushToast } = useNexus();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nexus.example.com';
  const manifestUrl = ecosystem?.embed?.manifest_url || `${origin}/v1/ecosystem`;
  const scriptSnippet =
    ecosystem?.embed?.script_snippet ||
    `<script src="${origin}/switcher.js" data-manifest="${manifestUrl}" defer></script>`;
  const htmlSnippet =
    ecosystem?.embed?.html_snippet ||
    `<a href="${origin}" aria-label="Open Aether Nexus" data-aether-switcher="${manifestUrl}">Aether Nexus</a>`;

  const copyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      pushToast('Copied to clipboard', { description: label, tone: 'success' });
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      pushToast('Copy failed', {
        description: 'Select the text manually and press Ctrl+C.',
        tone: 'warning',
      });
    }
  };

  return (
    <div className="space-y-5">
      <section className="nexus-surface p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text)]">Live ecosystem manifest</h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Feed Codex, Archive, Chronicle, or Tracker headers from one public JSON manifest so every app stays in sync.
            </p>
          </div>
          {ecosystem?.version && (
            <span className="nexus-pill font-[var(--font-mono)]">v{ecosystem.version}</span>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="flex-1 rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] px-3.5 py-2.5 text-xs text-[var(--text)] break-all">
            {manifestUrl}
          </code>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyText('manifest', manifestUrl, 'Manifest URL')}
              className="nexus-btn-secondary text-xs"
            >
              {copiedKey === 'manifest' ? (
                <>
                  <Check size={13} className="text-[var(--success)]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={13} aria-hidden="true" />
                  Copy URL
                </>
              )}
            </button>
            <a
              href={manifestUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="nexus-btn-ghost text-xs"
            >
              Preview
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="nexus-surface p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">Script snippet</h3>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Drop into any sibling app&apos;s HTML shell to mount the 9-dot Aether switcher.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText('script', scriptSnippet, 'Script snippet')}
            className="nexus-btn-secondary min-h-[34px] px-3 text-xs shrink-0"
          >
            {copiedKey === 'script' ? (
              <>
                <Check size={13} className="text-[var(--success)]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy size={13} aria-hidden="true" />
                Copy
              </>
            )}
          </button>
        </div>

        <pre className="rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] p-4 text-xs text-[var(--text-secondary)] overflow-x-auto leading-relaxed">
          <code>{scriptSnippet}</code>
        </pre>
      </section>

      <section className="nexus-surface p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">Static fallback markup</h3>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Minimal anchor tag for apps that prefer rendering the switcher button natively.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText('html', htmlSnippet, 'HTML snippet')}
            className="nexus-btn-secondary min-h-[34px] px-3 text-xs shrink-0"
          >
            {copiedKey === 'html' ? (
              <>
                <Check size={13} className="text-[var(--success)]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy size={13} aria-hidden="true" />
                Copy
              </>
            )}
          </button>
        </div>

        <pre className="rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface-well)] p-4 text-xs text-[var(--text-secondary)] overflow-x-auto leading-relaxed">
          <code>{htmlSnippet}</code>
        </pre>
      </section>
    </div>
  );
}

// ── Main Settings Page ──────────────────────────────────────────────────────

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: SettingsTab = useMemo(() => {
    const raw = searchParams.get('tab');
    return isValidTab(raw) ? raw : 'appearance';
  }, [searchParams]);

  const selectTab = (tab: SettingsTab) => {
    if (tab === 'appearance') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab }, { replace: true });
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-4 py-5 sm:px-6 lg:px-8 space-y-6 nexus-animate-in">
      <header className="pb-5 nexus-hairline-b">
        <h1 className="text-2xl sm:text-[2rem] font-semibold tracking-tight text-[var(--text)] leading-tight">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Customize your theme, manage satellite websites, stitch game aliases, and grab switcher embed code.
        </p>
      </header>

      {/* Tabs */}
      <nav
        aria-label="Settings sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
      >
        {TAB_ITEMS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => selectTab(tab.id)}
              className={`inline-flex items-center gap-2 min-h-[38px] rounded-[var(--nx-radius-md)] border px-3.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Section */}
      {activeTab === 'appearance' && <AppearanceTab />}
      {activeTab === 'links' && <LinksTab />}
      {activeTab === 'aliases' && <AliasesTab />}
      {activeTab === 'embed' && <EmbedTab />}
    </div>
  );
}

export default SettingsPage;
