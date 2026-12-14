import { authApi } from '@/features/auth/api/authApi';
import { setAuthExpiredHandler } from '@/lib/api-client';
import { queryClient } from '@/lib/query-client';
import { tokenStorage } from '@/lib/storage';

import {
  createAuthStore,
  type AuthApiPort,
  type AuthState,
  type AuthStatus,
  type CreateAuthStoreDeps,
  type LogoutOptions,
} from './authStoreCore';

export const useAuthStore = createAuthStore({
  authApi,
  tokenStorage,
  onClearCache: () => {
    queryClient.clear();
  },
});

setAuthExpiredHandler(() => {
  void useAuthStore.getState().logout({ skipServerRevoke: true });
});

export {
  createAuthStore,
  type AuthApiPort,
  type AuthState,
  type AuthStatus,
  type CreateAuthStoreDeps,
  type LogoutOptions,
};
