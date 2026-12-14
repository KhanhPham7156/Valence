import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  THEME_STORAGE_KEY,
  createThemeStore,
  isValidThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
  type ThemeState,
  type ThemeStorageAdapter,
} from './themeStoreCore';

export const useThemeStore = createThemeStore(AsyncStorage);

export {
  THEME_STORAGE_KEY,
  createThemeStore,
  isValidThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
  type ThemeState,
  type ThemeStorageAdapter,
};
