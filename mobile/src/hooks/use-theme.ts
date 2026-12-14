/**
 * Resolves the active Valence theme palette from user preference (light | dark | system)
 * and the device color scheme.
 */

import { Colors, type ThemePalette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { resolveTheme, useThemeStore, type ResolvedTheme } from '@/stores/themeStore';

export function useResolvedTheme(): ResolvedTheme {
  const preference = useThemeStore((state) => state.preference);
  const systemScheme = useColorScheme();

  return resolveTheme(preference, systemScheme);
}

export function useTheme(): ThemePalette {
  const resolvedTheme = useResolvedTheme();

  return Colors[resolvedTheme];
}
