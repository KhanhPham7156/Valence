import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createAuthApi,
  type AuthHttpClient,
  type AuthRequestConfig,
} from './authApiCore.ts';

interface CapturedCall {
  method: 'GET' | 'POST';
  url: string;
  body?: unknown;
  config?: AuthRequestConfig;
}

function createMockHttpClient(responses: Record<string, unknown> = {}) {
  const calls: CapturedCall[] = [];

  const client: AuthHttpClient = {
    async get<T>(url: string, config?: AuthRequestConfig) {
      calls.push({ method: 'GET', url, config });
      return { data: responses[`GET ${url}`] as T };
    },
    async post<T>(url: string, body?: unknown, config?: AuthRequestConfig) {
      calls.push({ method: 'POST', url, body, config });
      return { data: responses[`POST ${url}`] as T };
    },
  };

  return { client, calls };
}

describe('authApiCore', () => {
  it('calls login, register, refresh, logout, and getMe with expected headers and payloads', async () => {
    const user = {
      id: 1,
      email: 'khanh@valence.dev',
      username: 'khanh',
      emailVerified: true,
    };
    const authResponse = {
      tokenType: 'Bearer',
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
      user,
    };

    const { client, calls } = createMockHttpClient({
      'POST /auth/login': authResponse,
      'POST /auth/register': user,
      'POST /auth/refresh': authResponse,
      'POST /auth/logout': undefined,
      'GET /users/me': user,
    });

    const api = createAuthApi(client, () => 'iPhone 16 Pro');

    assert.deepEqual(
      await api.login({ usernameOrEmail: 'khanh', password: 'secret' }),
      authResponse,
    );
    assert.deepEqual(
      await api.register({
        username: 'khanh',
        email: 'khanh@valence.dev',
        password: 'secret',
      }),
      user,
    );
    assert.deepEqual(
      await api.refresh({ refreshToken: 'refresh-456' }),
      authResponse,
    );
    await api.logout({ refreshToken: 'refresh-456' });
    assert.deepEqual(await api.getMe(), user);

    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'POST /auth/login',
        'POST /auth/register',
        'POST /auth/refresh',
        'POST /auth/logout',
        'GET /users/me',
      ],
    );

    assert.deepEqual(calls[0]?.config, {
      headers: { 'X-Device-Name': 'iPhone 16 Pro' },
    });
    assert.deepEqual(calls[2]?.config, {
      headers: { 'X-Device-Name': 'iPhone 16 Pro' },
    });
  });

  it('calls verifyEmail, resendVerification, forgotPassword, and resetPassword endpoints', async () => {
    const verifyResp = { message: 'Email verified successfully.' };
    const resendResp = { message: 'Verification email sent.' };
    const forgotResp = { message: 'Password reset instructions sent.' };
    const resetResp = { message: 'Password has been reset.' };

    const { client, calls } = createMockHttpClient({
      'POST /auth/verify-email': verifyResp,
      'POST /auth/resend-verification': resendResp,
      'POST /auth/forgot-password': forgotResp,
      'POST /auth/reset-password': resetResp,
    });

    const api = createAuthApi(client, () => 'Valence Mobile');

    assert.deepEqual(
      await api.verifyEmail({ token: 'verify-tok-1' }),
      verifyResp,
    );
    assert.deepEqual(
      await api.resendVerification({ email: 'khanh@valence.dev' }),
      resendResp,
    );
    assert.deepEqual(
      await api.forgotPassword({ email: 'khanh@valence.dev' }),
      forgotResp,
    );
    assert.deepEqual(
      await api.resetPassword({
        token: 'reset-tok-1',
        newPassword: 'newPassword123',
        confirmPassword: 'newPassword123',
      }),
      resetResp,
    );

    assert.deepEqual(calls, [
      {
        method: 'POST',
        url: '/auth/verify-email',
        body: { token: 'verify-tok-1' },
        config: undefined,
      },
      {
        method: 'POST',
        url: '/auth/resend-verification',
        body: { email: 'khanh@valence.dev' },
        config: undefined,
      },
      {
        method: 'POST',
        url: '/auth/forgot-password',
        body: { email: 'khanh@valence.dev' },
        config: undefined,
      },
      {
        method: 'POST',
        url: '/auth/reset-password',
        body: {
          token: 'reset-tok-1',
          newPassword: 'newPassword123',
          confirmPassword: 'newPassword123',
        },
        config: undefined,
      },
    ]);
  });
});
