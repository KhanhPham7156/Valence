import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { TokenStorage } from '@/lib/api-client-core';

const ACCESS_TOKEN_KEY = 'valence_access_token';
const REFRESH_TOKEN_KEY = 'valence_refresh_token';

const webMemoryFallback = new Map<string, string>();

function isWebPlatform(): boolean {
  return Platform.OS === 'web';
}

function getWebItem(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Fall back to in-memory map when web storage is unavailable.
  }
  return webMemoryFallback.get(key) ?? null;
}

function setWebItem(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
      return;
    }
  } catch {
    // Fall back to in-memory map when web storage is unavailable.
  }
  webMemoryFallback.set(key, value);
}

function deleteWebItem(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage deletion errors.
  }
  webMemoryFallback.delete(key);
}

export async function getAccessToken(): Promise<string | null> {
  if (isWebPlatform()) {
    return getWebItem(ACCESS_TOKEN_KEY);
  }
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  if (isWebPlatform()) {
    return getWebItem(REFRESH_TOKEN_KEY);
  }
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function setTokens(
  accessToken: string,
  refreshToken: string,
): Promise<void> {
  if (isWebPlatform()) {
    setWebItem(ACCESS_TOKEN_KEY, accessToken);
    setWebItem(REFRESH_TOKEN_KEY, refreshToken);
    return;
  }
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
  ]);
}

export async function clearTokens(): Promise<void> {
  if (isWebPlatform()) {
    deleteWebItem(ACCESS_TOKEN_KEY);
    deleteWebItem(REFRESH_TOKEN_KEY);
    return;
  }
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}

export const tokenStorage: TokenStorage = {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
};
