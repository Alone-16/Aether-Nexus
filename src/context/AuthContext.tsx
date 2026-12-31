import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUser } from '@shared/types';
import {
  api,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  onUnauthorized,
  setTokens,
} from '@/lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authenticated: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (email: string, password: string, name?: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const token = getAccessToken();
    const refreshToken = getRefreshToken();
    if (!token && !refreshToken) {
      setUser(null);
      return null;
    }

    try {
      const profile = await api.me();
      setUser(profile);
      return profile;
    } catch {
      clearTokens();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await refreshUser();
      } finally {
        if (active) setLoading(false);
      }
    })();

    const unsubscribe = onUnauthorized(() => {
      if (active) setUser(null);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const session = await api.login(email.trim(), password);
    setTokens(session.access_token, session.refresh_token);
    setUser(session.user);
    return session.user;
  }, []);

  const register = useCallback(
    async (email: string, password: string, name?: string): Promise<AuthUser> => {
      const session = await api.register(email.trim(), password, name?.trim() || undefined);
      setTokens(session.access_token, session.refresh_token);
      setUser(session.user);
      return session.user;
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    const refreshToken = getRefreshToken();
    try {
      if (getAccessToken()) {
        await api.logout(refreshToken);
      }
    } catch {
      // Clear local session regardless of network outcome.
    } finally {
      clearTokens();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      authenticated: user !== null,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, loading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
