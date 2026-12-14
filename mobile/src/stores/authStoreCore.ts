import { create, type StoreApi, type UseBoundStore } from 'zustand';

import type { TokenStorage } from '../lib/api-client-core';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  TokenRefreshRequest,
  User,
} from '../types/domain';

export type AuthStatus = 'hydrating' | 'authenticated' | 'unauthenticated';

export interface AuthApiPort {
  login: (payload: LoginRequest) => Promise<AuthResponse>;
  register: (payload: RegisterRequest) => Promise<User>;
  logout: (payload: TokenRefreshRequest) => Promise<void>;
  getMe: () => Promise<User>;
}

export interface LogoutOptions {
  skipServerRevoke?: boolean;
}

export interface AuthState {
  user: User | null;
  status: AuthStatus;
  hydrate: () => Promise<void>;
  login: (payload: LoginRequest) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  logout: (options?: LogoutOptions) => Promise<void>;
  setUser: (user: User | null) => void;
}

export interface CreateAuthStoreDeps {
  authApi: AuthApiPort;
  tokenStorage: TokenStorage;
  onClearCache?: () => void;
}

export function createAuthStore(
  deps: CreateAuthStoreDeps,
): UseBoundStore<StoreApi<AuthState>> {
  const { authApi, tokenStorage, onClearCache } = deps;
  let activeHydration: Promise<void> | null = null;

  return create<AuthState>((set, get) => ({
    user: null,
    status: 'hydrating',

    hydrate: async () => {
      if (activeHydration) {
        return activeHydration;
      }

      activeHydration = (async () => {
        try {
          const [accessToken, refreshToken] = await Promise.all([
            tokenStorage.getAccessToken(),
            tokenStorage.getRefreshToken(),
          ]);

          if (!accessToken && !refreshToken) {
            set({ user: null, status: 'unauthenticated' });
            return;
          }

          const user = await authApi.getMe();
          set({ user, status: 'authenticated' });
        } catch {
          await tokenStorage.clearTokens();
          onClearCache?.();
          set({ user: null, status: 'unauthenticated' });
        } finally {
          activeHydration = null;
        }
      })();

      return activeHydration;
    },

    login: async (payload) => {
      const response = await authApi.login(payload);
      await tokenStorage.setTokens(response.accessToken, response.refreshToken);
      set({ user: response.user, status: 'authenticated' });
      return response.user;
    },

    register: async (payload) => {
      await authApi.register(payload);
      return get().login({
        usernameOrEmail: payload.username,
        password: payload.password,
      });
    },

    logout: async (options) => {
      const skipServerRevoke = options?.skipServerRevoke ?? false;

      if (!skipServerRevoke) {
        try {
          const refreshToken = await tokenStorage.getRefreshToken();
          if (refreshToken) {
            await authApi.logout({ refreshToken });
          }
        } catch {
          // Always complete local sign-out even if server revoke fails or is offline.
        }
      }

      await tokenStorage.clearTokens();
      onClearCache?.();
      set({ user: null, status: 'unauthenticated' });
    },

    setUser: (user) => {
      set({ user });
    },
  }));
}
