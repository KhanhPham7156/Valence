import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { toast } from '@/stores/toastStore';

import { createAppUpdateController, isAppUpdateSupported } from './useAppUpdateCore';

export function useAppUpdate() {
  const appStateRef = useRef<string | null | undefined>(AppState.currentState);

  useEffect(() => {
    if (
      !isAppUpdateSupported({
        isDev: __DEV__,
        platformOS: Platform.OS,
        isEnabled: Updates.isEnabled,
      })
    ) {
      return;
    }

    appStateRef.current = AppState.currentState;

    const controller = createAppUpdateController({
      isSupported: () =>
        isAppUpdateSupported({
          isDev: __DEV__,
          platformOS: Platform.OS,
          isEnabled: Updates.isEnabled,
        }),
      client: {
        checkForUpdateAsync: () => Updates.checkForUpdateAsync(),
        fetchUpdateAsync: () => Updates.fetchUpdateAsync(),
        reloadAsync: () => Updates.reloadAsync(),
      },
      onUpdateReady: (reload) => {
        toast.show({
          title: 'Update ready',
          message: 'Restart now to apply the latest version.',
          variant: 'info',
          durationMs: 0,
          action: {
            label: 'Restart now',
            onPress: reload,
          },
        });
      },
    });

    void controller.checkAndFetch();

    const subscription = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;
      if (prevState === 'background' && nextState === 'active') {
        void controller.checkAndFetch();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);
}
