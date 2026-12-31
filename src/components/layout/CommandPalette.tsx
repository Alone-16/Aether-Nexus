import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Compass,
  CornerDownLeft,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  Loader2,
  Palette,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { SearchResponse, SearchResult, SearchSource } from '@shared/types';
import { api } from '@/lib/api';
import { useNexus } from '@/context/NexusContext';
import { useTheme } from '@/context/ThemeContext';
import { getAppAccentVar, safeHref } from '@/lib/format';
import { THEMES } from '@/lib/themes';

interface PaletteItem {
  key: string;
  group: string;
  title: string;
  subtitle?: string | null;
  accent?: string;
  external?: boolean;
  icon: 'search' | 'constellation' | 'deck' | 'theme' | 'privacy' | 'status';
  run: () => void;
}

const SOURCE_LABELS: Record<SearchSource, string> = {
  games: 'Games',
  codex: 'Aether Codex',
  archive: 'Aether Archive',
  chronicle: 'Aether Chronicle',
  tracker: 'Aether Tracker',
  pins: 'Pinned',
  links: 'Satellites',
};

const SOURCE_ORDER: SearchSource[] = [
  'games',
  'archive',
  'codex',
  'chronicle',
  'tracker',
  'pins',
  'links',
];

export function CommandPalette() {
  const navigate = useNavigate();
  const { commandPaletteOpen, closeCommandPalette, setViewMode, pushToast } = useNexus();
  const { themeId, setTheme, privacyBlur, togglePrivacyBlur } = useTheme();

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchData, setSearchData] = useState<SearchResponse | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showThemes, setShowThemes] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  // Focus management & scroll lock
  useEffect(() => {
    if (!commandPaletteOpen) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      prevFocusRef.current?.focus?.();
      setQuery('');
      setSearchData(null);
      setSearchError(null);
      setActiveIndex(0);
      setShowThemes(false);
    };
  }, [commandPaletteOpen]);

  // Debounced search against GET /v1/search?q=...
  useEffect(() => {
    if (!commandPaletteOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchData(null);
      setSearchError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const res = await api.search(trimmed, controller.signal);
        setSearchData(res);
        setActiveIndex(0);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setSearchError(err instanceof Error ? err.message : 'Search failed.');
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [commandPaletteOpen, query]);

  const items = useMemo<PaletteItem[]>(() => {
    const out: PaletteItem[] = [];
    const trimmed = query.trim().toLowerCase();

    if (showThemes) {
      for (const theme of THEMES) {
        out.push({
          key: `theme-${theme.id}`,
          group: 'Switch theme',
          title: theme.name,
          subtitle: theme.id === themeId ? 'Active theme' : `${theme.mode} palette`,
          accent: theme.swatches[2],
          icon: 'theme',
          run: () => {
            setTheme(theme.id);
            pushToast(`Switched to ${theme.name}`, { tone: 'success' });
            closeCommandPalette();
          },
        });
      }
      return out;
    }

    // Remote grouped search results
    if (searchData && trimmed) {
      for (const source of SOURCE_ORDER) {
        const bucket: SearchResult[] =
          searchData.groups?.[source] ??
          searchData.results.filter((r) => r.source === source);

        for (const result of bucket) {
          out.push({
            key: `${source}-${result.id}`,
            group: SOURCE_LABELS[source],
            title: result.title,
            subtitle: result.subtitle ?? result.snippet ?? result.category,
            accent:
              result.accent_token?.startsWith('--')
                ? `var(${result.accent_token})`
                : getAppAccentVar(source === 'games' ? 'nexus' : source === 'links' ? 'satellite' : source),
            external: result.external,
            icon: 'search',
            run: () => {
              closeCommandPalette();
              if (result.external) {
                const safe = safeHref(result.href);
                if (safe) window.open(safe, '_blank', 'noopener,noreferrer');
              } else {
                navigate(result.href || '/');
              }
            },
          });
        }
      }
    }

    // Quick actions (always available when query is empty or matches)
    const quickActions: PaletteItem[] = [
      {
        key: 'cmd-constellation',
        group: 'Quick commands',
        title: 'Open Constellation',
        subtitle: 'Interactive orbital map of apps, games, and satellites',
        accent: 'var(--accent)',
        icon: 'constellation',
        run: () => {
          setViewMode('constellation');
          navigate('/');
          closeCommandPalette();
        },
      },
      {
        key: 'cmd-deck',
        group: 'Quick commands',
        title: 'Open Command Deck',
        subtitle: 'Home dashboard with apps, pins, and today timeline',
        accent: 'var(--accent)',
        icon: 'deck',
        run: () => {
          setViewMode('deck');
          navigate('/');
          closeCommandPalette();
        },
      },
      {
        key: 'cmd-theme',
        group: 'Quick commands',
        title: 'Switch Theme',
        subtitle: 'Choose from 6 observatory color palettes',
        accent: 'var(--gold)',
        icon: 'theme',
        run: () => {
          setShowThemes(true);
          setActiveIndex(0);
          inputRef.current?.focus();
        },
      },
      {
        key: 'cmd-privacy',
        group: 'Quick commands',
        title: privacyBlur ? 'Disable Privacy Blur' : 'Toggle Privacy Blur',
        subtitle: privacyBlur ? 'Reveal sensitive stats and pull counts' : 'Obscure pull counts and sensitive numbers',
        accent: 'var(--secondary)',
        icon: 'privacy',
        run: () => {
          togglePrivacyBlur();
          pushToast(privacyBlur ? 'Privacy blur off' : 'Privacy blur on', { tone: 'info' });
          closeCommandPalette();
        },
      },
      {
        key: 'cmd-status',
        group: 'Quick commands',
        title: 'Check Ecosystem Status',
        subtitle: 'Inspect live worker health and D1 bindings',
        accent: 'var(--success)',
        icon: 'status',
        run: () => {
          navigate('/status');
          closeCommandPalette();
        },
      },
    ];

    const filteredActions = trimmed
      ? quickActions.filter(
          (cmd) =>
            cmd.title.toLowerCase().includes(trimmed) ||
            (cmd.subtitle?.toLowerCase().includes(trimmed) ?? false),
        )
      : quickActions;

    return [...out, ...filteredActions];
  }, [
    query,
    searchData,
    showThemes,
    themeId,
    privacyBlur,
    setTheme,
    togglePrivacyBlur,
    setViewMode,
    navigate,
    closeCommandPalette,
    pushToast,
  ]);

  useEffect(() => {
    setActiveIndex((prev) => (items.length === 0 ? 0 : Math.min(prev, items.length - 1)));
  }, [items.length]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector<HTMLElement>(`[data-palette-idx="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (showThemes) {
          setShowThemes(false);
          setActiveIndex(0);
        } else {
          closeCommandPalette();
        }
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) => (items.length === 0 ? 0 : (prev - 1 + items.length) % items.length));
      } else if (event.key === 'Enter' && items[activeIndex]) {
        event.preventDefault();
        items[activeIndex].run();
      } else if (event.key === 'Tab') {
        // Keep focus inside palette
        const focusable = [inputRef.current].filter(Boolean) as HTMLElement[];
        if (focusable.length > 0 && document.activeElement !== inputRef.current) {
          event.preventDefault();
          inputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [commandPaletteOpen, showThemes, items, activeIndex, closeCommandPalette]);

  if (!commandPaletteOpen) return null;

  // Group items preserving order
  const grouped: Array<{ label: string; entries: Array<{ item: PaletteItem; index: number }> }> = [];
  items.forEach((item, index) => {
    const existing = grouped.find((g) => g.label === item.group);
    if (existing) {
      existing.entries.push({ item, index });
    } else {
      grouped.push({ label: item.group, entries: [{ item, index }] });
    }
  });

  const renderIcon = (item: PaletteItem) => {
    switch (item.icon) {
      case 'constellation':
        return <Compass size={16} aria-hidden="true" />;
      case 'deck':
        return <LayoutGrid size={16} aria-hidden="true" />;
      case 'theme':
        return <Palette size={16} aria-hidden="true" />;
      case 'privacy':
        return privacyBlur ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />;
      case 'status':
        return <Activity size={16} aria-hidden="true" />;
      default:
        return <Sparkles size={15} aria-hidden="true" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-start justify-center pt-[10vh] px-4 pb-6"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[2px]"
        onClick={closeCommandPalette}
        aria-hidden="true"
      />

      <div className="nexus-modal nexus-animate-in relative w-full max-w-2xl overflow-hidden flex flex-col max-h-[76dvh]">
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3 nexus-hairline-b">
          {loading ? (
            <Loader2 size={18} className="text-[var(--accent)] animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Search size={18} className="text-[var(--muted)] shrink-0" aria-hidden="true" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (showThemes) setShowThemes(false);
            }}
            placeholder={
              showThemes
                ? 'Choose a theme with arrow keys...'
                : 'Search Codex, Archive, Chronicle, Tracker, or run a command...'
            }
            aria-label="Search ecosystem and commands"
            aria-autocomplete="list"
            aria-controls="command-palette-list"
            className="w-full bg-transparent text-sm sm:text-base text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          {showThemes && (
            <button
              type="button"
              onClick={() => setShowThemes(false)}
              className="nexus-pill hover:border-[var(--border-strong)] text-xs"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={closeCommandPalette}
            aria-label="Close command palette"
            className="nexus-btn-ghost min-h-[34px] min-w-[34px] p-1"
          >
            <X size={16} />
          </button>
        </div>

        {/* Results */}
        <div
          id="command-palette-list"
          ref={listRef}
          role="listbox"
          className="flex-1 overflow-y-auto p-2"
        >
          {searchError && (
            <div className="mx-2 my-2 rounded-[var(--nx-radius-md)] border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--text)]">
              {searchError}
            </div>
          )}

          {grouped.length === 0 && !loading ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[var(--text)]">No matches for "{query.trim()}"</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Try searching for a game title, guide topic, or quick command.
              </p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.label} className="mb-2 last:mb-0">
                <p className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-[var(--muted)]">
                  {group.label}
                </p>
                {group.entries.map(({ item, index }) => {
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      data-palette-idx={index}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={item.run}
                      className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-[var(--nx-radius-md)] text-left transition-colors ${
                        isActive
                          ? 'bg-[var(--surface-active)] text-[var(--text)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-sm)] border border-[var(--border)] bg-[var(--surface-well)] shrink-0"
                        style={{ color: item.accent || 'var(--accent)' }}
                      >
                        {renderIcon(item)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[var(--text)] truncate flex items-center gap-1.5">
                          <span className="truncate">{item.title}</span>
                          {item.external && (
                            <ExternalLink size={12} className="text-[var(--muted)] shrink-0" aria-hidden="true" />
                          )}
                        </p>
                        {item.subtitle && (
                          <p className="text-xs text-[var(--muted)] truncate">{item.subtitle}</p>
                        )}
                      </div>
                      {isActive && (
                        <CornerDownLeft size={14} className="text-[var(--accent)] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 nexus-hairline-t bg-[var(--surface-well)]/70 text-[11px] text-[var(--muted)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="nexus-kbd">↑</span>
              <span className="nexus-kbd">↓</span>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="nexus-kbd">Enter</span>
              Open
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <span className="nexus-kbd">Esc</span>
              Close
            </span>
          </div>
          {searchData && query.trim() && (
            <span className="nexus-tabular">{searchData.total} results</span>
          )}
        </div>
      </div>
    </div>
  );
}
