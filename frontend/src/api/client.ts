import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { ApiErrorBody } from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let accessTokenMemory: string | null = null;
let refreshTokenStorage: string | null = null;

try {
  refreshTokenStorage = localStorage.getItem('devforge_refresh_token');
} catch {
  refreshTokenStorage = null;
}

export function setAuthTokens(accessToken: string | null, refreshToken?: string | null): void {
  accessTokenMemory = accessToken;
  if (refreshToken !== undefined) {
    refreshTokenStorage = refreshToken;
    try {
      if (refreshToken) {
        localStorage.setItem('devforge_refresh_token', refreshToken);
      } else {
        localStorage.removeItem('devforge_refresh_token');
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export function getStoredRefreshToken(): string | null {
  return refreshTokenStorage;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessTokenMemory) {
    config.headers.Authorization = `Bearer ${accessTokenMemory}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;

export function registerSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

async function performSingleFlightRefresh(): Promise<string | null> {
  if (!refreshTokenStorage) {
    return null;
  }
  if (!refreshPromise) {
    refreshPromise = axios
      .post<{ accessToken: string; refreshToken: string }>(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken: refreshTokenStorage },
        { withCredentials: true, timeout: 10_000 }
      )
      .then((res) => {
        setAuthTokens(res.data.accessToken, res.data.refreshToken);
        return res.data.accessToken;
      })
      .catch(() => {
        setAuthTokens(null, null);
        onSessionExpired?.();
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isAuthRoute = original?.url?.includes('/auth/login') || original?.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true;
      const newToken = await performSingleFlightRefresh();
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      }
    }

    return Promise.reject(error);
  }
);

export function extractApiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    const apiErr = err.response?.data?.error;
    if (apiErr) {
      if (apiErr.details && apiErr.details.length > 0) {
        return apiErr.details.map((d) => (d.field ? `${d.field}: ${d.issue}` : d.issue)).join('; ');
      }
      return apiErr.message;
    }
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
