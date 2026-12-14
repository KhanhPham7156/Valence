import { DarkTheme, DefaultTheme } from 'expo-router';
import { Platform } from 'react-native';

import {
  Colors,
  Radii,
  Spacing,
  Typography,
  type ThemeColor,
  type ThemePalette,
} from '@/constants/tokens';
import type { ResolvedTheme } from '@/stores/themeStoreCore';

export { Colors, Radii, Spacing, Typography, type ThemeColor, type ThemePalette };

export type NavigationTheme = typeof DefaultTheme;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'Inter, ui-sans-serif, system-ui, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    rounded: '"SF Pro Rounded", system-ui, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
});

export function getNavigationTheme(mode: ResolvedTheme): NavigationTheme {
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  const palette = Colors[mode];

  return {
    ...base,
    dark: mode === 'dark',
    colors: {
      ...base.colors,
      primary: palette.accent,
      background: palette.background,
      card: palette.card,
      text: palette.text,
      border: palette.border,
      notification: palette.danger,
    },
  };
}
