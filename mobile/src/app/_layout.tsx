import { QueryClientProvider, focusManager } from '@tanstack/react-query';
import {
  Stack,
  ThemeProvider,
  useRootNavigationState,
  useRouter,
  useSegments,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, StyleSheet, type AppStateStatus } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedLaunchSplash } from '@/components/AnimatedLaunchSplash';
import { ToastViewport } from '@/components/ui/Toast';
import { getNavigationTheme } from '@/constants/theme';
import { useResolvedTheme } from '@/hooks/use-theme';
import { useAppUpdate } from '@/hooks/useAppUpdate';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/authStore';
import { useLanguageStore } from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore when splash screen auto-hide prevention is unavailable (e.g. web / fast refresh).
});

function onAppStateChange(status: AppStateStatus) {
  if (Platform.OS !== 'web') {
    focusManager.setFocused(status === 'active');
  }
}

export default function RootLayout() {
  useAppUpdate();

  const hydrateTheme = useThemeStore((state) => state.hydrate);
  const themeHydrated = useThemeStore((state) => state.hydrated);
  const hydrateLanguage = useLanguageStore((state) => state.hydrate);
  const languageHydrated = useLanguageStore((state) => state.hydrated);
  const syncLanguageFromUser = useLanguageStore((state) => state.syncFromUser);
  const hydrateAuth = useAuthStore((state) => state.hydrate);
  const authStatus = useAuthStore((state) => state.status);
  const userLanguage = useAuthStore((state) => state.user?.language);
  const resolvedTheme = useResolvedTheme();

  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  useEffect(() => {
    void hydrateTheme();
    void hydrateLanguage();
    void hydrateAuth();
  }, [hydrateTheme, hydrateLanguage, hydrateAuth]);

  useEffect(() => {
    if (userLanguage) {
      void syncLanguageFromUser(userLanguage);
    }
  }, [userLanguage, syncLanguageFromUser]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', onAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  const isReady =
    themeHydrated && languageHydrated && authStatus !== 'hydrating';

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync().catch(() => {
        // Ignore if splash screen is already hidden.
      });
    }
  }, [isReady]);

  useEffect(() => {
    if (authStatus === 'hydrating' || !rootNavigationState?.key) {
      return;
    }

    const inAuthGroup = segments[0] === '(auth)';

    if (authStatus === 'unauthenticated' && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (authStatus === 'authenticated' && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [authStatus, rootNavigationState?.key, router, segments]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <ThemeProvider value={getNavigationTheme(resolvedTheme)}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen
                name="transactions/new"
                options={{ presentation: 'modal' }}
              />
              <Stack.Screen name="transactions/[id]" />
              <Stack.Screen name="categories/index" />
              <Stack.Screen name="recurring/index" />
              <Stack.Screen name="settings/index" />
              <Stack.Screen name="settings/profile" />
              <Stack.Screen name="settings/change-password" />
              <Stack.Screen name="settings/sessions" />
            </Stack>
            <ToastViewport />
            <AnimatedLaunchSplash isReady={isReady} />
            <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
          </ThemeProvider>
        </SafeAreaProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
