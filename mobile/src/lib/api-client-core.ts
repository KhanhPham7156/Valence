import {
  AxiosError,
  AxiosHeaders,
  create as createAxios,
  isAxiosError,
  type AxiosAdapter,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

import type { ApiError } from '../types/api';

export interface TokenStorage {
  getAccessToken: () => Promise<string | null>;
  getRefreshToken: () => Promise<string | null>;
  setTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  clearTokens: () => Promise<void>;
}

export interface CreateApiClientOptions {
  baseURL: string;
  tokenStorage: TokenStorage;
  timeout?: number;
  adapter?: AxiosAdapter;
  refreshClient?: AxiosInstance;
  getAuthExpiredHandler?: () => (() => void) | null;
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface RefreshTokenPayload {
  accessToken: string;
  refreshToken: string;
}

export function isApiError(value: unknown): value is ApiError {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.status === 'number' &&
    typeof candidate.error === 'string' &&
    typeof candidate.message === 'string' &&
    typeof candidate.path === 'string' &&
    typeof candidate.timestamp === 'string'
  );
}

function isRecordOfStrings(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  return Object.values(value).every((item) => typeof item === 'string');
}

export function normalizeApiError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (isAxiosError(error)) {
    const responseData = error.response?.data;
    const path = error.config?.url ?? '';

    if (responseData && typeof responseData === 'object') {
      const payload = responseData as Record<string, unknown>;
      const status =
        typeof payload.status === 'number'
          ? payload.status
          : (error.response?.status ?? 0);
      const errLabel =
        typeof payload.error === 'string'
          ? payload.error
          : (error.response?.statusText || 'Request Error');
      const message =
        typeof payload.message === 'string' && payload.message.trim().length > 0
          ? payload.message
          : error.message || 'An unexpected error occurred';
      const timestamp =
        typeof payload.timestamp === 'string'
          ? payload.timestamp
          : new Date().toISOString();
      const responsePath = typeof payload.path === 'string' ? payload.path : path;
      const details = isRecordOfStrings(payload.details) ? payload.details : undefined;

      return details
        ? { timestamp, status, error: errLabel, message, path: responsePath, details }
        : { timestamp, status, error: errLabel, message, path: responsePath };
    }

    if (error.response) {
      return {
        timestamp: new Date().toISOString(),
        status: error.response.status,
        error: error.response.statusText || 'Request Error',
        message: error.message || 'Request failed',
        path,
      };
    }

    return {
      timestamp: new Date().toISOString(),
      status: 0,
      error: 'Network Error',
      message: error.message || 'Unable to reach the server. Please check your connection.',
      path,
    };
  }

  if (error instanceof Error) {
    return {
      timestamp: new Date().toISOString(),
      status: 0,
      error: 'Unexpected Error',
      message: error.message || 'An unexpected error occurred',
      path: '',
    };
  }

  return {
    timestamp: new Date().toISOString(),
    status: 0,
    error: 'Unexpected Error',
    message: 'An unexpected error occurred',
    path: '',
  };
}

function shouldSkipRefresh(url: string | undefined): boolean {
  if (!url) {
    return false;
  }

  return url.includes('/auth/') || url.includes('/users/me/change-password');
}

function setAuthorizationHeader(
  config: InternalAxiosRequestConfig,
  token: string,
): void {
  if (!config.headers) {
    config.headers = new AxiosHeaders();
  }
  config.headers.Authorization = `Bearer ${token}`;
}

export function createApiClient(options: CreateApiClientOptions): AxiosInstance {
  const {
    baseURL,
    tokenStorage,
    timeout = 15_000,
    adapter,
    refreshClient,
    getAuthExpiredHandler,
  } = options;

  const client = createAxios({
    baseURL,
    timeout,
    adapter,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  const refreshHttpClient =
    refreshClient ??
    createAxios({
      baseURL,
      timeout,
      adapter,
      headers: {
        'Content-Type': 'application/json',
      },
    });

  let refreshPromise: Promise<string | null> | null = null;

  async function refreshAccessToken(): Promise<string | null> {
    const refreshToken = await tokenStorage.getRefreshToken();
    if (!refreshToken) {
      await tokenStorage.clearTokens();
      getAuthExpiredHandler?.()?.();
      return null;
    }

    try {
      const response = await refreshHttpClient.post<RefreshTokenPayload>(
        '/auth/refresh',
        { refreshToken },
      );

      const { accessToken: nextAccess, refreshToken: nextRefresh } = response.data;
      if (!nextAccess || !nextRefresh) {
        throw new Error('Invalid refresh response payload');
      }

      await tokenStorage.setTokens(nextAccess, nextRefresh);
      return nextAccess;
    } catch {
      await tokenStorage.clearTokens();
      getAuthExpiredHandler?.()?.();
      return null;
    }
  }

  client.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
    const accessToken = await tokenStorage.getAccessToken();
    if (accessToken) {
      setAuthorizationHeader(config, accessToken);
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const originalRequest = error.config as RetryableRequestConfig | undefined;

      if (
        error.response?.status === 401 &&
        originalRequest &&
        !originalRequest._retry &&
        !shouldSkipRefresh(originalRequest.url)
      ) {
        originalRequest._retry = true;

        if (!refreshPromise) {
          refreshPromise = refreshAccessToken().finally(() => {
            refreshPromise = null;
          });
        }

        const nextAccessToken = await refreshPromise;
        if (nextAccessToken) {
          setAuthorizationHeader(originalRequest, nextAccessToken);
          return client(originalRequest);
        }
      }

      return Promise.reject(normalizeApiError(error));
    },
  );

  return client;
}
