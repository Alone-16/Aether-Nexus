import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  CreateCustomLinkInput,
  CreateGameLinkInput,
  CreatePinInput,
  CustomLink,
  EcosystemManifest,
  GameLink,
  GameListItem,
  OverviewPayload,
  PinItem,
  UpdateCustomLinkInput,
  UpdateGameLinkInput,
  ViewMode,
} from '@shared/types';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

const VIEW_MODE_STORAGE_KEY = 'aether_nexus_view_mode';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

function readStoredViewMode(): ViewMode {
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    return raw === 'constellation' ? 'constellation' : 'deck';
  } catch {
    return 'deck';
  }
}

interface NexusContextValue {
  overview: OverviewPayload | null;
  ecosystem: EcosystemManifest | null;
  games: GameListItem[];
  pins: PinItem[];
  links: CustomLink[];
  gameLinks: GameLink[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  trackerRestricted: boolean;

  viewMode: ViewMode;
  setViewMode: (mode: ViewMode, persist?: boolean) => void;
  defaultView: ViewMode;
  setDefaultView: (mode: ViewMode) => void;

  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  toggleCommandPalette: () => void;

  toasts: ToastItem[];
  pushToast: (title: string, opts?: { description?: string; tone?: ToastTone }) => void;
  dismissToast: (id: string) => void;

  refreshAll: (opts?: { silent?: boolean }) => Promise<void>;
  refreshOverview: () => Promise<void>;
  refreshPins: () => Promise<void>;
  refreshLinks: () => Promise<void>;
  refreshGameLinks: () => Promise<void>;

  addPin: (input: CreatePinInput) => Promise<PinItem>;
  removePin: (id: string) => Promise<void>;
  reorderPins: (orderedIds: string[]) => Promise<void>;

  addLink: (input: CreateCustomLinkInput) => Promise<CustomLink>;
  updateLink: (id: string, input: UpdateCustomLinkInput) => Promise<CustomLink>;
  removeLink: (id: string) => Promise<void>;

  addGameLink: (input: CreateGameLinkInput) => Promise<GameLink>;
  updateGameLink: (id: string, input: UpdateGameLinkInput) => Promise<GameLink>;
  removeGameLink: (id: string) => Promise<void>;
}

const NexusContext = createContext<NexusContextValue | null>(null);

export function NexusProvider({ children }: { children: ReactNode }) {
  const { authenticated } = useAuth();
  const { applyServerPreferences } = useTheme();

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [ecosystem, setEcosystem] = useState<EcosystemManifest | null>(null);
  const [games, setGames] = useState<GameListItem[]>([]);
  const [pins, setPins] = useState<PinItem[]>([]);
  const [links, setLinks] = useState<CustomLink[]>([]);
  const [gameLinks, setGameLinks] = useState<GameLink[]>([]);
  const [trackerRestricted, setTrackerRestricted] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewModeState] = useState<ViewMode>(readStoredViewMode);
  const [defaultView, setDefaultViewState] = useState<ViewMode>(readStoredViewMode);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const applyPrefsRef = useRef(applyServerPreferences);
  applyPrefsRef.current = applyServerPreferences;

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, opts?: { description?: string; tone?: ToastTone }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const tone = opts?.tone ?? 'info';
      setToasts((prev) => [...prev.slice(-3), { id, title, description: opts?.description, tone }]);
      const timer = window.setTimeout(() => dismissToast(id), 4200);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!authenticated) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authenticated]);

  const setViewMode = useCallback((mode: ViewMode, persist = false) => {
    setViewModeState(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures.
    }
    if (persist) {
      setDefaultViewState(mode);
      api.updatePreferences({ default_view: mode }).catch(() => {
        // Keep local selection even if backend sync fails.
      });
    }
  }, []);

  const setDefaultView = useCallback((mode: ViewMode) => {
    setDefaultViewState(mode);
    setViewModeState(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures.
    }
    api.updatePreferences({ default_view: mode }).catch(() => {
      // Keep local selection even if backend sync fails.
    });
  }, []);

  const refreshEcosystem = useCallback(async () => {
    try {
      const data = await api.getEcosystem();
      setEcosystem(data);
    } catch {
      // Non-fatal; manifest falls back cleanly.
    }
  }, []);

  const refreshOverview = useCallback(async () => {
    if (!authenticated) return;
    const data = await api.getOverview();
    setOverview(data);
    setPins(data.pins);
    setLinks(data.satellites);
    setTrackerRestricted(Boolean(data.stats?.tracker_restricted));
  }, [authenticated]);

  const refreshPins = useCallback(async () => {
    if (!authenticated) return;
    const nextPins = await api.getPins();
    setPins(nextPins);
  }, [authenticated]);

  const refreshLinks = useCallback(async () => {
    if (!authenticated) return;
    const nextLinks = await api.getLinks();
    setLinks(nextLinks);
    refreshEcosystem();
  }, [authenticated, refreshEcosystem]);

  const refreshGameLinks = useCallback(async () => {
    if (!authenticated) return;
    const nextGameLinks = await api.getGameLinks();
    setGameLinks(nextGameLinks);
  }, [authenticated]);

  const refreshAll = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!authenticated) return;
      if (opts?.silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const [ecoRes, overviewRes, gamesRes, pinsRes, linksRes, gameLinksRes, prefsRes] =
          await Promise.allSettled([
            api.getEcosystem(),
            api.getOverview(),
            api.getGames(),
            api.getPins(),
            api.getLinks(),
            api.getGameLinks(),
            api.getPreferences(),
          ]);

        if (ecoRes.status === 'fulfilled') setEcosystem(ecoRes.value);
        if (overviewRes.status === 'fulfilled') {
          setOverview(overviewRes.value);
          setTrackerRestricted(Boolean(overviewRes.value.stats?.tracker_restricted));
        } else {
          setError(
            overviewRes.reason instanceof Error
              ? overviewRes.reason.message
              : 'Could not load Nexus overview.',
          );
        }
        if (gamesRes.status === 'fulfilled') {
          setGames(gamesRes.value.games);
          setTrackerRestricted((prev) => prev || Boolean(gamesRes.value.tracker_restricted));
        }
        if (pinsRes.status === 'fulfilled') setPins(pinsRes.value);
        if (linksRes.status === 'fulfilled') setLinks(linksRes.value);
        if (gameLinksRes.status === 'fulfilled') setGameLinks(gameLinksRes.value);
        if (prefsRes.status === 'fulfilled') {
          const prefs = prefsRes.value;
          applyPrefsRef.current(prefs);
          if (prefs.default_view === 'deck' || prefs.default_view === 'constellation') {
            setDefaultViewState(prefs.default_view);
            setViewModeState(prefs.default_view);
            try {
              window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, prefs.default_view);
            } catch {
              // Ignore storage failures.
            }
          }
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authenticated],
  );

  // Public ecosystem load on initial mount
  useEffect(() => {
    refreshEcosystem();
  }, [refreshEcosystem]);

  // Authenticated hydration / sign-out cleanup
  useEffect(() => {
    if (authenticated) {
      refreshAll();
    } else {
      setOverview(null);
      setGames([]);
      setPins([]);
      setLinks([]);
      setGameLinks([]);
      setError(null);
      setCommandPaletteOpen(false);
      setTrackerRestricted(false);
    }
  }, [authenticated, refreshAll]);

  const addPin = useCallback(
    async (input: CreatePinInput): Promise<PinItem> => {
      const created = await api.createPin(input);
      setPins((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order));
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              pins: [...prev.pins, created].sort((a, b) => a.sort_order - b.sort_order),
            }
          : prev,
      );
      pushToast('Pinned to deck', { description: created.title, tone: 'success' });
      return created;
    },
    [pushToast],
  );

  const removePin = useCallback(
    async (id: string): Promise<void> => {
      await api.deletePin(id);
      setPins((prev) => prev.filter((item) => item.id !== id));
      setOverview((prev) =>
        prev ? { ...prev, pins: prev.pins.filter((item) => item.id !== id) } : prev,
      );
      pushToast('Pin removed', { tone: 'info' });
    },
    [pushToast],
  );

  const reorderPins = useCallback(async (orderedIds: string[]): Promise<void> => {
    const updated = await api.reorderPins({ ordered_ids: orderedIds });
    setPins(updated);
    setOverview((prev) => (prev ? { ...prev, pins: updated } : prev));
  }, []);

  const addLink = useCallback(
    async (input: CreateCustomLinkInput): Promise<CustomLink> => {
      const created = await api.createLink(input);
      setLinks((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order));
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              satellites: [...prev.satellites, created].sort((a, b) => a.sort_order - b.sort_order),
            }
          : prev,
      );
      refreshEcosystem();
      pushToast('Satellite added', { description: created.name, tone: 'success' });
      return created;
    },
    [pushToast, refreshEcosystem],
  );

  const updateLink = useCallback(
    async (id: string, input: UpdateCustomLinkInput): Promise<CustomLink> => {
      const updated = await api.updateLink(id, input);
      setLinks((prev) =>
        prev
          .map((item) => (item.id === id ? updated : item))
          .sort((a, b) => a.sort_order - b.sort_order),
      );
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              satellites: prev.satellites
                .map((item) => (item.id === id ? updated : item))
                .sort((a, b) => a.sort_order - b.sort_order),
            }
          : prev,
      );
      refreshEcosystem();
      pushToast('Satellite updated', { description: updated.name, tone: 'success' });
      return updated;
    },
    [pushToast, refreshEcosystem],
  );

  const removeLink = useCallback(
    async (id: string): Promise<void> => {
      await api.deleteLink(id);
      setLinks((prev) => prev.filter((item) => item.id !== id));
      setOverview((prev) =>
        prev ? { ...prev, satellites: prev.satellites.filter((item) => item.id !== id) } : prev,
      );
      refreshEcosystem();
      pushToast('Satellite removed', { tone: 'info' });
    },
    [pushToast, refreshEcosystem],
  );

  const addGameLink = useCallback(
    async (input: CreateGameLinkInput): Promise<GameLink> => {
      const created = await api.createGameLink(input);
      setGameLinks((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order));
      await refreshAll({ silent: true });
      pushToast('Game alias added', { description: created.display_name, tone: 'success' });
      return created;
    },
    [pushToast, refreshAll],
  );

  const updateGameLink = useCallback(
    async (id: string, input: UpdateGameLinkInput): Promise<GameLink> => {
      const updated = await api.updateGameLink(id, input);
      setGameLinks((prev) =>
        prev
          .map((item) => (item.id === id ? updated : item))
          .sort((a, b) => a.sort_order - b.sort_order),
      );
      await refreshAll({ silent: true });
      pushToast('Game alias updated', { description: updated.display_name, tone: 'success' });
      return updated;
    },
    [pushToast, refreshAll],
  );

  const removeGameLink = useCallback(
    async (id: string): Promise<void> => {
      await api.deleteGameLink(id);
      setGameLinks((prev) => prev.filter((item) => item.id !== id));
      await refreshAll({ silent: true });
      pushToast('Game alias removed', { tone: 'info' });
    },
    [pushToast, refreshAll],
  );

  const openCommandPalette = useCallback(() => setCommandPaletteOpen(true), []);
  const closeCommandPalette = useCallback(() => setCommandPaletteOpen(false), []);
  const toggleCommandPalette = useCallback(() => setCommandPaletteOpen((prev) => !prev), []);

  const value = useMemo<NexusContextValue>(
    () => ({
      overview,
      ecosystem,
      games,
      pins,
      links,
      gameLinks,
      loading,
      refreshing,
      error,
      trackerRestricted,
      viewMode,
      setViewMode,
      defaultView,
      setDefaultView,
      commandPaletteOpen,
      setCommandPaletteOpen,
      openCommandPalette,
      closeCommandPalette,
      toggleCommandPalette,
      toasts,
      pushToast,
      dismissToast,
      refreshAll,
      refreshOverview,
      refreshPins,
      refreshLinks,
      refreshGameLinks,
      addPin,
      removePin,
      reorderPins,
      addLink,
      updateLink,
      removeLink,
      addGameLink,
      updateGameLink,
      removeGameLink,
    }),
    [
      overview,
      ecosystem,
      games,
      pins,
      links,
      gameLinks,
      loading,
      refreshing,
      error,
      trackerRestricted,
      viewMode,
      setViewMode,
      defaultView,
      setDefaultView,
      commandPaletteOpen,
      openCommandPalette,
      closeCommandPalette,
      toggleCommandPalette,
      toasts,
      pushToast,
      dismissToast,
      refreshAll,
      refreshOverview,
      refreshPins,
      refreshLinks,
      refreshGameLinks,
      addPin,
      removePin,
      reorderPins,
      addLink,
      updateLink,
      removeLink,
      addGameLink,
      updateGameLink,
      removeGameLink,
    ],
  );

  return <NexusContext.Provider value={value}>{children}</NexusContext.Provider>;
}

export function useNexus(): NexusContextValue {
  const ctx = useContext(NexusContext);
  if (!ctx) {
    throw new Error('useNexus must be used within a NexusProvider');
  }
  return ctx;
}
