import { ENV } from '@/constants/env';
import {
  createApiClient,
  isApiError,
  normalizeApiError,
  type CreateApiClientOptions,
  type TokenStorage,
} from '@/lib/api-client-core';
import { tokenStorage } from '@/lib/storage';

let authExpiredHandler: (() => void) | null = null;

/**
 * Register a callback invoked whenever refresh-token rotation fails
 * (wired to authStore.logout() in Task 4).
 */
export function setAuthExpiredHandler(handler: (() => void) | null): void {
  authExpiredHandler = handler;
}

export const apiClient = createApiClient({
  baseURL: ENV.apiBaseUrl,
  tokenStorage,
  getAuthExpiredHandler: () => authExpiredHandler,
});

export {
  createApiClient,
  isApiError,
  normalizeApiError,
  type CreateApiClientOptions,
  type TokenStorage,
};
