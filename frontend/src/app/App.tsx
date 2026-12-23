import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { router } from '@/app/router';
import { refreshAccessToken } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';
import { useLanguageStore } from '@/stores/languageStore';

export function App() {
  const initLanguage = useLanguageStore((state) => state.initLanguage);
  const syncFromUser = useLanguageStore((state) => state.syncFromUser);
  const userLanguage = useAuthStore((state) => state.user?.language);

  useEffect(() => {
    initLanguage();
  }, [initLanguage]);

  useEffect(() => {
    const { hasSession, accessToken, setHydrating } = useAuthStore.getState();
    if (hasSession && !accessToken) {
      setHydrating(true);
      void refreshAccessToken().finally(() => {
        useAuthStore.getState().setHydrating(false);
      });
    }
  }, []);

  useEffect(() => {
    if (userLanguage) {
      syncFromUser(userLanguage);
    }
  }, [userLanguage, syncFromUser]);

  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
