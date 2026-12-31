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
import type { ThemeId, UserPreferences } from '@shared/types';
import { api, getAccessToken } from '@/lib/api';
import { DEFAULT_THEME_ID, getThemeMeta, isValidThemeId, type ThemeMeta } from '@/lib/themes';

const THEME_STORAGE_KEY = 'aether_nexus_theme';
const PRIVACY_STORAGE_KEY = 'aether_nexus_privacy';
const LOCAL_PROBES_STORAGE_KEY = 'aether_nexus_local_probes';

function readStoredTheme(): ThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidThemeId(raw) ? raw : DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

function readStoredBool(key: string, fallback = false): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

interface ThemeContextValue {
  themeId: ThemeId;
  theme: ThemeMeta;
  isDark: boolean;
  privacyBlur: boolean;
  showLocalProbes: boolean;
  setTheme: (id: ThemeId, persist?: boolean) => void;
  setPrivacyBlur: (enabled: boolean, persist?: boolean) => void;
  togglePrivacyBlur: () => void;
  setShowLocalProbes: (enabled: boolean, persist?: boolean) => void;
  applyServerPreferences: (prefs: UserPreferences) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(() => {
    const initial = readStoredTheme();
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', initial);
    }
    return initial;
  });

  const [privacyBlur, setPrivacyBlurState] = useState<boolean>(() => {
    const initial = readStoredBool(PRIVACY_STORAGE_KEY, false);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('aether-privacy-active', initial);
    }
    return initial;
  });

  const [showLocalProbes, setShowLocalProbesState] = useState<boolean>(() =>
    readStoredBool(LOCAL_PROBES_STORAGE_KEY, false),
  );

  const transitionTimerRef = useRef<number | null>(null);

  const applyThemeAttribute = useCallback((nextId: ThemeId, animate: boolean) => {
    const root = document.documentElement;
    if (animate) {
      root.setAttribute('data-theme-transitioning', '');
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      transitionTimerRef.current = window.setTimeout(() => {
        root.removeAttribute('data-theme-transitioning');
        transitionTimerRef.current = null;
      }, 280);
    }
    root.setAttribute('data-theme', nextId);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextId);
    } catch {
      // Ignore storage failures.
    }
  }, []);

  useEffect(() => {
    applyThemeAttribute(themeId, false);
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, [themeId, applyThemeAttribute]);

  useEffect(() => {
    document.documentElement.classList.toggle('aether-privacy-active', privacyBlur);
    try {
      window.localStorage.setItem(PRIVACY_STORAGE_KEY, String(privacyBlur));
    } catch {
      // Ignore storage failures.
    }
  }, [privacyBlur]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_PROBES_STORAGE_KEY, String(showLocalProbes));
    } catch {
      // Ignore storage failures.
    }
  }, [showLocalProbes]);

  const setTheme = useCallback(
    (nextId: ThemeId, persist = true) => {
      if (!isValidThemeId(nextId)) return;
      applyThemeAttribute(nextId, true);
      setThemeIdState(nextId);
      if (persist && getAccessToken()) {
        api.updatePreferences({ theme_id: nextId }).catch(() => {
          // Preference remains saved locally if backend is unreachable.
        });
      }
    },
    [applyThemeAttribute],
  );

  const setPrivacyBlur = useCallback((enabled: boolean, persist = true) => {
    setPrivacyBlurState(enabled);
    if (persist && getAccessToken()) {
      api.updatePreferences({ privacy_blur: enabled }).catch(() => {
        // Remains saved locally if backend is unreachable.
      });
    }
  }, []);

  const togglePrivacyBlur = useCallback(() => {
    setPrivacyBlur(!privacyBlur, true);
  }, [privacyBlur, setPrivacyBlur]);

  const setShowLocalProbes = useCallback((enabled: boolean, persist = true) => {
    setShowLocalProbesState(enabled);
    if (persist && getAccessToken()) {
      api.updatePreferences({ show_local_probes: enabled }).catch(() => {
        // Remains saved locally if backend is unreachable.
      });
    }
  }, []);

  const applyServerPreferences = useCallback(
    (prefs: UserPreferences) => {
      if (isValidThemeId(prefs.theme_id) && prefs.theme_id !== themeId) {
        applyThemeAttribute(prefs.theme_id, false);
        setThemeIdState(prefs.theme_id);
      }
      if (typeof prefs.privacy_blur === 'boolean') {
        setPrivacyBlurState(prefs.privacy_blur);
      }
      if (typeof prefs.show_local_probes === 'boolean') {
        setShowLocalProbesState(prefs.show_local_probes);
      }
    },
    [themeId, applyThemeAttribute],
  );

  const theme = useMemo(() => getThemeMeta(themeId), [themeId]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeId,
      theme,
      isDark: theme.mode === 'dark',
      privacyBlur,
      showLocalProbes,
      setTheme,
      setPrivacyBlur,
      togglePrivacyBlur,
      setShowLocalProbes,
      applyServerPreferences,
    }),
    [
      themeId,
      theme,
      privacyBlur,
      showLocalProbes,
      setTheme,
      setPrivacyBlur,
      togglePrivacyBlur,
      setShowLocalProbes,
      applyServerPreferences,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
