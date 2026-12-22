import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AxiosError,
  AxiosHeaders,
  create as createAxios,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';

import {
  createApiClient,
  isApiError,
  normalizeApiError,
  type TokenStorage,
} from './api-client-core.ts';

function createMemoryTokenStorage(initial?: {
  accessToken?: string | null;
  refreshToken?: string | null;
}) {
  let accessToken: string | null = initial?.accessToken ?? null;
  let refreshToken: string | null = initial?.refreshToken ?? null;
  let clearCalls = 0;

  const storage: TokenStorage = {
    async getAccessToken() {
      return accessToken;
    },
    async getRefreshToken() {
      return refreshToken;
    },
    async setTokens(nextAccess: string, nextRefresh: string) {
      accessToken = nextAccess;
      refreshToken = nextRefresh;
    },
    async clearTokens() {
      clearCalls += 1;
      accessToken = null;
      refreshToken = null;
    },
  };

  return {
    storage,
    getState: () => ({ accessToken, refreshToken, clearCalls }),
  };
}

function createHttpError(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown,
): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    {
      data,
      status,
      statusText: String(status),
      headers: {},
      config,
    },
  );
}

describe('api-client-core', () => {
  it('attaches Bearer access token when stored and omits when absent', async () => {
    const capturedAuthHeaders: (string | undefined)[] = [];
    const adapter: AxiosAdapter = async (config) => {
      const authHeader = config.headers?.Authorization;
      capturedAuthHeaders.push(typeof authHeader === 'string' ? authHeader : undefined);
      return {
        data: { ok: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const { storage } = createMemoryTokenStorage({ accessToken: 'token-123' });
    const client = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: storage,
      adapter,
    });

    await client.get('/accounts');
    await storage.clearTokens();
    await client.get('/accounts');

    assert.deepEqual(capturedAuthHeaders, ['Bearer token-123', undefined]);
  });

  it('queues concurrent 401 requests behind a single refresh call and retries with rotated token', async () => {
    const { storage, getState } = createMemoryTokenStorage({
      accessToken: 'expired-access',
      refreshToken: 'refresh-v1',
    });

    let refreshCallCount = 0;
    const refreshClient = createAxios({
      baseURL: 'http://localhost:8080/api/v1',
      adapter: async (config) => {
        refreshCallCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        const body = JSON.parse(String(config.data)) as { refreshToken: string };
        assert.equal(body.refreshToken, 'refresh-v1');
        return {
          data: {
            accessToken: 'fresh-access-v2',
            refreshToken: 'refresh-v2',
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      },
    });

    const adapter: AxiosAdapter = async (config) => {
      const auth = config.headers?.Authorization;
      if (auth === 'Bearer expired-access') {
        throw createHttpError(config, 401, {
          timestamp: '2026-12-14T10:00:00',
          status: 401,
          error: 'Unauthorized',
          message: 'JWT expired',
          path: config.url ?? '',
        });
      }
      assert.equal(auth, 'Bearer fresh-access-v2');
      return {
        data: { url: config.url, ok: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const client = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: storage,
      adapter,
      refreshClient,
    });

    const [res1, res2, res3] = await Promise.all([
      client.get('/accounts'),
      client.get('/budgets'),
      client.get('/transactions'),
    ]);

    assert.equal(refreshCallCount, 1);
    assert.deepEqual(res1.data, { url: '/accounts', ok: true });
    assert.deepEqual(res2.data, { url: '/budgets', ok: true });
    assert.deepEqual(res3.data, { url: '/transactions', ok: true });
    assert.equal(getState().accessToken, 'fresh-access-v2');
    assert.equal(getState().refreshToken, 'refresh-v2');
  });

  it('clears tokens and triggers onAuthExpired when refresh fails', async () => {
    const { storage, getState } = createMemoryTokenStorage({
      accessToken: 'expired-access',
      refreshToken: 'revoked-refresh',
    });

    let authExpiredCalls = 0;

    const refreshClient = createAxios({
      baseURL: 'http://localhost:8080/api/v1',
      adapter: async (config) => {
        throw createHttpError(config, 403, {
          timestamp: '2026-12-14T10:00:00',
          status: 403,
          error: 'Forbidden',
          message: 'Refresh token expired',
          path: '/api/v1/auth/refresh',
        });
      },
    });

    const adapter: AxiosAdapter = async (config) => {
      throw createHttpError(config, 401, {
        timestamp: '2026-12-14T10:00:00',
        status: 401,
        error: 'Unauthorized',
        message: 'JWT expired',
        path: '/api/v1/accounts',
      });
    };

    const client = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: storage,
      adapter,
      refreshClient,
      getAuthExpiredHandler: () => () => {
        authExpiredCalls += 1;
      },
    });

    await assert.rejects(
      () => client.get('/accounts'),
      (err: unknown) => {
        assert.equal(isApiError(err), true);
        if (isApiError(err)) {
          assert.equal(err.status, 401);
          assert.equal(err.message, 'JWT expired');
        }
        return true;
      },
    );

    assert.equal(authExpiredCalls, 1);
    assert.equal(getState().accessToken, null);
    assert.equal(getState().refreshToken, null);
    assert.equal(getState().clearCalls, 1);
  });

  it('does not attempt refresh for /auth/* or /users/me/change-password 401 responses', async () => {
    const { storage } = createMemoryTokenStorage({
      accessToken: 'valid-access',
      refreshToken: 'valid-refresh',
    });

    let refreshCallCount = 0;
    const refreshClient = createAxios({
      baseURL: 'http://localhost:8080/api/v1',
      adapter: async (config) => {
        refreshCallCount += 1;
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      },
    });

    const adapter: AxiosAdapter = async (config) => {
      throw createHttpError(config, 401, {
        timestamp: '2026-12-14T10:00:00',
        status: 401,
        error: 'Unauthorized',
        message: 'Username or password is not correct',
        path: config.url ?? '',
      });
    };

    const client = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: storage,
      adapter,
      refreshClient,
    });

    await assert.rejects(() => client.post('/auth/login', {}));
    await assert.rejects(() => client.patch('/users/me/change-password', {}));

    assert.equal(refreshCallCount, 0);
  });

  it('normalizes GlobalExceptionHandler payloads including validation details and network errors', () => {
    const config: InternalAxiosRequestConfig = {
      headers: new AxiosHeaders(),
      url: '/transactions',
    };

    const validationAxiosError = createHttpError(config, 400, {
      timestamp: '2026-12-14T10:00:00',
      status: 400,
      error: 'Bad Request',
      message: 'Validation failed',
      path: '/api/v1/transactions',
      details: { amount: 'Amount must be greater than 0' },
    });

    const normalized = normalizeApiError(validationAxiosError);
    assert.equal(normalized.status, 400);
    assert.equal(normalized.error, 'Bad Request');
    assert.equal(normalized.message, 'Validation failed');
    assert.equal(normalized.path, '/api/v1/transactions');
    assert.deepEqual(normalized.details, { amount: 'Amount must be greater than 0' });

    const networkError = new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    const normalizedNetwork = normalizeApiError(networkError);
    assert.equal(normalizedNetwork.status, 0);
    assert.equal(normalizedNetwork.error, 'Network Error');
    assert.equal(normalizedNetwork.path, '/transactions');

    assert.equal(normalizeApiError(normalized), normalized);
    assert.equal(isApiError(null), false);
    assert.equal(isApiError({ status: 400 }), false);

    const stringBodyError = createHttpError(config, 502, 'Bad Gateway');
    const normalizedStringBody = normalizeApiError(stringBodyError);
    assert.equal(normalizedStringBody.status, 502);
    assert.equal(normalizedStringBody.path, '/transactions');

    const badDetailsError = createHttpError(config, 400, {
      status: 400,
      error: 'Bad Request',
      message: 'Invalid',
      details: { amount: 123 },
    });
    assert.equal(normalizeApiError(badDetailsError).details, undefined);

    const genericErr = normalizeApiError(new Error('Boom'));
    assert.equal(genericErr.status, 0);
    assert.equal(genericErr.error, 'Unexpected Error');
    assert.equal(genericErr.message, 'Boom');

    const unknownErr = normalizeApiError('unexpected-string');
    assert.equal(unknownErr.status, 0);
    assert.equal(unknownErr.message, 'An unexpected error occurred');
  });

  it('clears tokens and avoids retry loops when refresh token is missing, refresh payload is invalid, or retry returns 401', async () => {
    const noRefresh = createMemoryTokenStorage({ accessToken: 'stale-access', refreshToken: null });
    let expiredCount = 0;
    const clientNoRefresh = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: noRefresh.storage,
      adapter: async (config) => {
        throw createHttpError(config, 401, { message: 'Expired' });
      },
      getAuthExpiredHandler: () => () => {
        expiredCount += 1;
      },
    });
    await assert.rejects(() => clientNoRefresh.get('/accounts'));
    assert.equal(expiredCount, 1);
    assert.equal(noRefresh.getState().clearCalls, 1);

    const badPayload = createMemoryTokenStorage({ accessToken: 'a1', refreshToken: 'r1' });
    let badPayloadExpired = 0;
    const clientBadRefresh = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: badPayload.storage,
      adapter: async (config) => {
        throw createHttpError(config, 401, { message: 'Expired' });
      },
      refreshClient: createAxios({
        baseURL: 'http://localhost:8080/api/v1',
        adapter: async (config) => ({
          data: { accessToken: '' },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }),
      }),
      getAuthExpiredHandler: () => () => {
        badPayloadExpired += 1;
      },
    });
    await assert.rejects(() => clientBadRefresh.get('/budgets'));
    assert.equal(badPayloadExpired, 1);
    assert.equal(badPayload.getState().accessToken, null);

    const retry401 = createMemoryTokenStorage({ accessToken: 'a1', refreshToken: 'r1' });
    let refreshCalls = 0;
    let requestCalls = 0;
    const clientRetry401 = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: retry401.storage,
      adapter: async (config) => {
        requestCalls += 1;
        throw createHttpError(config, 401, { message: 'Still unauthorized' });
      },
      refreshClient: createAxios({
        baseURL: 'http://localhost:8080/api/v1',
        adapter: async (config) => {
          refreshCalls += 1;
          return {
            data: { accessToken: 'a2', refreshToken: 'r2' },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          };
        },
      }),
    });
    await assert.rejects(() => clientRetry401.get('/budgets'));
    assert.equal(refreshCalls, 1);
    assert.equal(requestCalls, 2);
  });

  it('attaches Idempotency-Key automatically on POST requests and skips GET/auth/FormData', async () => {
    const captured: { url: string | undefined; key: unknown }[] = [];
    const adapter: AxiosAdapter = async (config) => {
      captured.push({
        url: config.url,
        key: config.headers?.get?.('Idempotency-Key') ?? config.headers?.['Idempotency-Key'],
      });
      return {
        data: { ok: true },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    };

    const { storage } = createMemoryTokenStorage({ accessToken: 'token-123' });
    const client = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: storage,
      adapter,
    });

    await client.post('/transactions', { amount: 50000 });
    await client.post('/transactions', { amount: 50000 }, { headers: { 'Idempotency-Key': 'caller-key-1' } });
    await client.get('/transactions');
    await client.post('/auth/login', { username: 'alice', password: 'secret' });
    await client.post('/users/me/avatar', new FormData());

    assert.equal(typeof captured[0].key, 'string');
    assert.ok((captured[0].key as string).length > 0);
    assert.equal(captured[1].key, 'caller-key-1');
    assert.equal(captured[2].key, undefined);
    assert.equal(captured[3].key, undefined);
    assert.equal(captured[4].key, undefined);
  });

  it('preserves the exact same Idempotency-Key across 401 token refresh retries on POST', async () => {
    const { storage } = createMemoryTokenStorage({
      accessToken: 'expired-access',
      refreshToken: 'refresh-v1',
    });

    const seenKeys: unknown[] = [];
    const refreshClient = createAxios({
      baseURL: 'http://localhost:8080/api/v1',
      adapter: async (config) => ({
        data: { accessToken: 'fresh-access-v2', refreshToken: 'refresh-v2' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }),
    });

    const adapter: AxiosAdapter = async (config) => {
      const key = config.headers?.get?.('Idempotency-Key') ?? config.headers?.['Idempotency-Key'];
      seenKeys.push(key);
      if (config.headers?.Authorization === 'Bearer expired-access') {
        throw createHttpError(config, 401, { message: 'JWT expired' });
      }
      return {
        data: { id: 42 },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    };

    const client = createApiClient({
      baseURL: 'http://localhost:8080/api/v1',
      tokenStorage: storage,
      adapter,
      refreshClient,
    });

    const res = await client.post('/transactions', { amount: 120000 });
    assert.equal(res.status, 201);
    assert.equal(seenKeys.length, 2);
    assert.equal(typeof seenKeys[0], 'string');
    assert.equal(seenKeys[1], seenKeys[0]);
  });
});
