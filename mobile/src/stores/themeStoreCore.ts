import { create, type StoreApi, type UseBoundStore } from 'zustand';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'valence-theme-preference';

export interface ThemeStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

export interface ThemeState {
  preference: ThemePreference;
  hydrated: boolean;
  hydrate: () => Promise<ThemePreference>;
  setPreference: (preference: ThemePreference) => Promise<void>;
}

export function isValidThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function resolveTheme(
  preference: ThemePreference,
  systemScheme: string | null | undefined,
): ResolvedTheme {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }

  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function createThemeStore(
  storage: ThemeStorageAdapter,
): UseBoundStore<StoreApi<ThemeState>> {
  return create<ThemeState>((set) => ({
    preference: 'system',
    hydrated: false,
    hydrate: async () => {
      try {
        const stored = await storage.getItem(THEME_STORAGE_KEY);
        const resolvedPreference: ThemePreference = isValidThemePreference(stored)
          ? stored
          : 'system';
        set({ preference: resolvedPreference, hydrated: true });
        return resolvedPreference;
      } catch {
        set({ preference: 'system', hydrated: true });
        return 'system';
      }
    },
    setPreference: async (preference) => {
      set({ preference });
      try {
        await storage.setItem(THEME_STORAGE_KEY, preference);
      } catch {
        // Ignore storage write errors so the UI theme still updates smoothly.
      }
    },
  }));
}
