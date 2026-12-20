import { create, type StoreApi, type UseBoundStore } from 'zustand';

export type AppLanguage = 'en' | 'vi';

export const LANGUAGE_STORAGE_KEY = 'valence-language';

export interface LanguageStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

export interface LanguageState {
  language: AppLanguage;
  hydrated: boolean;
  hydrate: () => Promise<AppLanguage>;
  setLanguage: (language: AppLanguage) => Promise<void>;
  syncFromUser: (userLanguage?: string | null) => Promise<void>;
}

export function normalizeLanguage(value?: string | null): AppLanguage {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) {
    return 'en';
  }
  if (normalized === 'vi' || normalized.startsWith('vi-') || normalized.startsWith('vi_')) {
    return 'vi';
  }
  return 'en';
}

export function getLocaleForLanguage(language: AppLanguage): 'vi-VN' | 'en-US' {
  return language === 'vi' ? 'vi-VN' : 'en-US';
}

export function createLanguageStore(
  storage: LanguageStorageAdapter,
): UseBoundStore<StoreApi<LanguageState>> {
  return create<LanguageState>((set, get) => ({
    language: 'en',
    hydrated: false,
    hydrate: async () => {
      try {
        const stored = await storage.getItem(LANGUAGE_STORAGE_KEY);
        const resolved = normalizeLanguage(stored);
        set({ language: resolved, hydrated: true });
        return resolved;
      } catch {
        set({ language: 'en', hydrated: true });
        return 'en';
      }
    },
    setLanguage: async (language) => {
      const resolved = normalizeLanguage(language);
      set({ language: resolved });
      try {
        await storage.setItem(LANGUAGE_STORAGE_KEY, resolved);
      } catch {
        // Ignore storage write errors so the UI language still updates smoothly.
      }
    },
    syncFromUser: async (userLanguage) => {
      const trimmed = userLanguage?.trim();
      if (!trimmed) {
        return;
      }
      const resolved = normalizeLanguage(trimmed);
      if (get().language !== resolved) {
        await get().setLanguage(resolved);
      } else {
        try {
          await storage.setItem(LANGUAGE_STORAGE_KEY, resolved);
        } catch {
          // Ignore storage write errors.
        }
      }
    },
  }));
}
