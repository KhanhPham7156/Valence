import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore, type AuthUser } from '@/stores/authStore';
import { applyIdempotencyKey } from '@/lib/idempotency';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Client-Type': 'web',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  applyIdempotencyKey(config.method, config.url, config.data, config.headers);
  return config;
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, setTokens, setUser, logout } = useAuthStore.getState();

  try {
    const response = await axios.post<{
      accessToken: string;
      refreshToken?: string | null;
      user?: AuthUser;
    }>(
      `${API_BASE_URL}/auth/refresh`,
      refreshToken ? { refreshToken } : {},
      {
        withCredentials: true,
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Type': 'web',
        },
      },
    );

    const { accessToken: newAccess, refreshToken: newRefresh, user } = response.data;
    setTokens(newAccess, newRefresh ?? null);
    if (user) {
      setUser(user);
    }
    return newAccess;
  } catch {
    logout();
    return null;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/') &&
      !originalRequest.url?.includes('/users/me/change-password')
    ) {
      originalRequest._retry = true;

      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }

      const newAccessToken = await refreshPromise;
      if (newAccessToken) {
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      }
    }

    return Promise.reject(error);
  },
);
