import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getNavigationTheme } from '@/constants/theme';
import { useResolvedTheme } from '@/hooks/use-theme';
import { useThemeStore } from '@/stores/themeStore';

export default function RootLayout() {
  const hydrateTheme = useThemeStore((state) => state.hydrate);
  const resolvedTheme = useResolvedTheme();

  useEffect(() => {
    void hydrateTheme();
  }, [hydrateTheme]);

  return (
    <SafeAreaProvider>
      <ThemeProvider value={getNavigationTheme(resolvedTheme)}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)" />
        </Stack>
        <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
