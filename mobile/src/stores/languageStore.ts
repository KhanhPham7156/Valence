import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  LANGUAGE_STORAGE_KEY,
  createLanguageStore,
  getLocaleForLanguage,
  normalizeLanguage,
  type AppLanguage,
  type LanguageState,
  type LanguageStorageAdapter,
} from './languageStoreCore';

export const useLanguageStore = createLanguageStore(AsyncStorage);

export {
  LANGUAGE_STORAGE_KEY,
  createLanguageStore,
  getLocaleForLanguage,
  normalizeLanguage,
  type AppLanguage,
  type LanguageState,
  type LanguageStorageAdapter,
};
