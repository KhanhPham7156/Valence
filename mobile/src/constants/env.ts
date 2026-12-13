const DEFAULT_API_BASE_URL = 'http://localhost:8080/api/v1';

export const ENV = {
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL,
} as const;
