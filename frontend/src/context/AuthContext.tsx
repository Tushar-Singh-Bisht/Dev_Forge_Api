import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/endpoints';
import {
  getStoredRefreshToken,
  registerSessionExpiredHandler,
  setAuthTokens,
} from '../api/client';
import { ExperienceLevel, SafeUser } from '../types/api';

interface AuthContextValue {
  user: SafeUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    experienceLevel?: ExperienceLevel;
    favoriteStack?: string[];
  }) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: SafeUser | null) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      setUser(null);
    });

    const restoreSession = async () => {
      const storedRefresh = getStoredRefreshToken();
      if (!storedRefresh) {
        setIsLoading(false);
        return;
      }
      try {
        const res = await authApi.refresh(storedRefresh);
        setAuthTokens(res.accessToken, res.refreshToken);
        setUser(res.user);
      } catch {
        setAuthTokens(null, null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    void restoreSession();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    setAuthTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
  }, []);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      experienceLevel?: ExperienceLevel;
      favoriteStack?: string[];
    }) => {
      const res = await authApi.register(payload);
      setAuthTokens(res.accessToken, res.refreshToken);
      setUser(res.user);
    },
    []
  );

  const logout = useCallback(async () => {
    const stored = getStoredRefreshToken();
    try {
      await authApi.logout(stored ?? undefined);
    } finally {
      setAuthTokens(null, null);
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await authApi.me();
    setUser(res.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, register, logout, setUser, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
