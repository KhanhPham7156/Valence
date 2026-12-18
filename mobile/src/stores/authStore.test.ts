import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { TokenStorage } from '../lib/api-client-core.ts';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  TokenRefreshRequest,
  User,
} from '../types/domain.ts';
import {
  createAuthStore,
  type AuthApiPort,
} from './authStoreCore.ts';

const MOCK_USER: User = {
  id: 1,
  email: 'khanh@valence.dev',
  username: 'khanhpham',
  fullName: 'Khanh Pham',
  phoneNumber: null,
  avatarUrl: null,
  defaultCurrency: 'VND',
  language: 'vi',
  timezone: 'Asia/Ho_Chi_Minh',
  role: 'USER',
  emailVerified: true,
  isActive: true,
  lastLoginAt: '2026-12-14T10:00:00',
  createdAt: '2026-01-01T00:00:00',
  updatedAt: '2026-12-14T10:00:00',
};

const MOCK_AUTH_RESPONSE: AuthResponse = {
  tokenType: 'Bearer',
  accessToken: 'access-123',
  refreshToken: 'refresh-456',
  user: MOCK_USER,
};

function createTestHarness(overrides?: {
  initialAccess?: string | null;
  initialRefresh?: string | null;
  getMeImpl?: () => Promise<User>;
  loginImpl?: (payload: LoginRequest) => Promise<AuthResponse>;
  registerImpl?: (payload: RegisterRequest) => Promise<User>;
  logoutImpl?: (payload: TokenRefreshRequest) => Promise<void>;
}) {
  let accessToken: string | null = overrides?.initialAccess ?? null;
  let refreshToken: string | null = overrides?.initialRefresh ?? null;
  let cacheClears = 0;
  const calls = {
    getMe: 0,
    login: [] as LoginRequest[],
    register: [] as RegisterRequest[],
    logout: [] as TokenRefreshRequest[],
  };

  const tokenStorage: TokenStorage = {
    async getAccessToken() {
      return accessToken;
    },
    async getRefreshToken() {
      return refreshToken;
    },
    async setTokens(nextAccess, nextRefresh) {
      accessToken = nextAccess;
      refreshToken = nextRefresh;
    },
    async clearTokens() {
      accessToken = null;
      refreshToken = null;
    },
  };

  const authApi: AuthApiPort = {
    async login(payload) {
      calls.login.push(payload);
      return overrides?.loginImpl ? overrides.loginImpl(payload) : MOCK_AUTH_RESPONSE;
    },
    async register(payload) {
      calls.register.push(payload);
      return overrides?.registerImpl ? overrides.registerImpl(payload) : MOCK_USER;
    },
    async logout(payload) {
      calls.logout.push(payload);
      if (overrides?.logoutImpl) {
        await overrides.logoutImpl(payload);
      }
    },
    async getMe() {
      calls.getMe += 1;
      return overrides?.getMeImpl ? overrides.getMeImpl() : MOCK_USER;
    },
  };

  const store = createAuthStore({
    authApi,
    tokenStorage,
    onClearCache: () => {
      cacheClears += 1;
    },
  });

  return {
    store,
    calls,
    getTokens: () => ({ accessToken, refreshToken }),
    getCacheClears: () => cacheClears,
  };
}

describe('authStoreCore', () => {
  it('starts in hydrating status with null user', () => {
    const { store } = createTestHarness();
    assert.equal(store.getState().status, 'hydrating');
    assert.equal(store.getState().user, null);
  });

  it('hydrate sets unauthenticated without calling getMe when no tokens are stored', async () => {
    const { store, calls } = createTestHarness();

    await store.getState().hydrate();

    assert.equal(calls.getMe, 0);
    assert.equal(store.getState().status, 'unauthenticated');
    assert.equal(store.getState().user, null);
  });

  it('hydrate authenticates user when stored tokens resolve getMe', async () => {
    const { store, calls } = createTestHarness({
      initialAccess: 'stored-access',
      initialRefresh: 'stored-refresh',
    });

    await store.getState().hydrate();

    assert.equal(calls.getMe, 1);
    assert.equal(store.getState().status, 'authenticated');
    assert.deepEqual(store.getState().user, MOCK_USER);
  });

  it('hydrate deduplicates concurrent calls', async () => {
    const { store, calls } = createTestHarness({
      initialAccess: 'stored-access',
      initialRefresh: 'stored-refresh',
      getMeImpl: async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return MOCK_USER;
      },
    });

    await Promise.all([store.getState().hydrate(), store.getState().hydrate()]);

    assert.equal(calls.getMe, 1);
    assert.equal(store.getState().status, 'authenticated');
  });

  it('hydrate clears tokens and cache when getMe fails', async () => {
    const { store, getTokens, getCacheClears } = createTestHarness({
      initialAccess: 'expired-access',
      initialRefresh: 'expired-refresh',
      getMeImpl: async () => {
        throw new Error('Unauthorized');
      },
    });

    await store.getState().hydrate();

    assert.equal(store.getState().status, 'unauthenticated');
    assert.equal(store.getState().user, null);
    assert.deepEqual(getTokens(), { accessToken: null, refreshToken: null });
    assert.equal(getCacheClears(), 1);
  });

  it('login stores tokens and marks user authenticated', async () => {
    const { store, calls, getTokens } = createTestHarness();

    const user = await store.getState().login({
      usernameOrEmail: 'khanhpham',
      password: 'password123',
    });

    assert.equal(calls.login.length, 1);
    assert.deepEqual(user, MOCK_USER);
    assert.equal(store.getState().status, 'authenticated');
    assert.deepEqual(getTokens(), {
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
    });
  });

  it('register creates user and automatically logs in to persist tokens', async () => {
    const { store, calls, getTokens } = createTestHarness();

    const user = await store.getState().register({
      username: 'khanhpham',
      email: 'khanh@valence.dev',
      password: 'password123',
      fullName: 'Khanh Pham',
    });

    assert.equal(calls.register.length, 1);
    assert.deepEqual(calls.login, [
      { usernameOrEmail: 'khanhpham', password: 'password123' },
    ]);
    assert.deepEqual(user, MOCK_USER);
    assert.equal(store.getState().status, 'authenticated');
    assert.deepEqual(getTokens(), {
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
    });
  });

  it('logout revokes refresh token, clears SecureStore, and clears query cache', async () => {
    const { store, calls, getTokens, getCacheClears } = createTestHarness({
      initialAccess: 'access-123',
      initialRefresh: 'refresh-456',
    });
    await store.getState().hydrate();

    await store.getState().logout();

    assert.deepEqual(calls.logout, [{ refreshToken: 'refresh-456' }]);
    assert.deepEqual(getTokens(), { accessToken: null, refreshToken: null });
    assert.equal(getCacheClears(), 1);
    assert.equal(store.getState().status, 'unauthenticated');
    assert.equal(store.getState().user, null);
  });

  it('logout still signs out locally when server revoke fails or is skipped', async () => {
    const { store, calls, getTokens, getCacheClears } = createTestHarness({
      initialAccess: 'access-123',
      initialRefresh: 'refresh-456',
      logoutImpl: async () => {
        throw new Error('Network offline');
      },
    });
    await store.getState().hydrate();

    await store.getState().logout();
    assert.equal(calls.logout.length, 1);
    assert.equal(store.getState().status, 'unauthenticated');
    assert.deepEqual(getTokens(), { accessToken: null, refreshToken: null });
    assert.equal(getCacheClears(), 1);

    await store.getState().login({
      usernameOrEmail: 'khanhpham',
      password: 'password123',
    });
    await store.getState().logout({ skipServerRevoke: true });
    assert.equal(calls.logout.length, 1);
    assert.equal(store.getState().status, 'unauthenticated');
    assert.equal(getCacheClears(), 2);
  });

  it('setUser updates user directly and logout skips server revoke when refresh token is absent', async () => {
    const { store, calls, getCacheClears } = createTestHarness({
      initialAccess: 'access-only',
      initialRefresh: null,
    });
    await store.getState().hydrate();

    const updatedUser: User = { ...MOCK_USER, fullName: 'Updated Name', defaultCurrency: 'USD' };
    store.getState().setUser(updatedUser);
    assert.deepEqual(store.getState().user, updatedUser);

    await store.getState().logout();
    assert.equal(calls.logout.length, 0);
    assert.equal(store.getState().user, null);
    assert.equal(store.getState().status, 'unauthenticated');
    assert.equal(getCacheClears(), 1);
  });
});
