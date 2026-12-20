import { create } from 'zustand';

export type AppLanguage = 'en' | 'vi';

export const LANGUAGE_STORAGE_KEY = 'valence-language';

export function normalizeLanguage(value?: string | null): AppLanguage {
  const trimmed = value?.trim().toLowerCase();
  if (trimmed && trimmed.startsWith('vi')) {
    return 'vi';
  }
  return 'en';
}

export function getLocaleForLanguage(lang: AppLanguage): 'vi-VN' | 'en-US' {
  return lang === 'vi' ? 'vi-VN' : 'en-US';
}

function resolveStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') {
    return 'en';
  }

  try {
    const stored = window.localStorage?.getItem(LANGUAGE_STORAGE_KEY);
    if (stored) {
      return normalizeLanguage(stored);
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }

  return 'en';
}

function persistLanguage(language: AppLanguage): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage?.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Ignore storage write errors in restricted browser contexts.
  }
}

export function applyLanguageToDocument(language: AppLanguage): void {
  if (typeof document === 'undefined' || !document.documentElement) {
    return;
  }

  document.documentElement.lang = language;
}

interface LanguageState {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  initLanguage: () => AppLanguage;
  syncFromUser: (userLanguage?: string | null) => void;
}

const initialLanguage = resolveStoredLanguage();
applyLanguageToDocument(initialLanguage);

export const useLanguageStore = create<LanguageState>((set) => ({
  language: initialLanguage,
  setLanguage: (lang) => {
    const normalized = normalizeLanguage(lang);
    persistLanguage(normalized);
    applyLanguageToDocument(normalized);
    set({ language: normalized });
  },
  initLanguage: () => {
    const resolved = resolveStoredLanguage();
    applyLanguageToDocument(resolved);
    set({ language: resolved });
    return resolved;
  },
  syncFromUser: (userLanguage) => {
    const trimmed = userLanguage?.trim();
    if (!trimmed) {
      return;
    }
    const normalized = normalizeLanguage(trimmed);
    persistLanguage(normalized);
    applyLanguageToDocument(normalized);
    set({ language: normalized });
  },
}));
