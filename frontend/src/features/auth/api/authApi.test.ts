import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAuthApi, type AuthHttpClient } from './authApiCore.ts';

interface CapturedCall {
  method: string;
  url: string;
  data?: unknown;
}

function createMockClient(responses: Record<string, unknown>) {
  const calls: CapturedCall[] = [];

  const client: AuthHttpClient = {
    async get<T>(url: string) {
      calls.push({ method: 'GET', url });
      return { data: responses[`GET ${url}`] as T };
    },
    async post<T>(url: string, data?: unknown) {
      calls.push({ method: 'POST', url, data });
      return { data: responses[`POST ${url}`] as T };
    },
    async delete<T = void>(url: string) {
      calls.push({ method: 'DELETE', url });
      return { data: responses[`DELETE ${url}`] as T };
    },
  };

  return { client, calls };
}

describe('createAuthApi', () => {
  it('calls verifyEmail via POST /auth/verify-email', async () => {
    const { client, calls } = createMockClient({
      'POST /auth/verify-email': { message: 'Email verified successfully' },
    });
    const api = createAuthApi(client);

    const res = await api.verifyEmail({ token: 'tok-123' });

    assert.equal(res.message, 'Email verified successfully');
    assert.deepEqual(calls, [
      { method: 'POST', url: '/auth/verify-email', data: { token: 'tok-123' } },
    ]);
  });

  it('calls resendVerification via POST /auth/resend-verification', async () => {
    const { client, calls } = createMockClient({
      'POST /auth/resend-verification': { message: 'Verification link sent' },
    });
    const api = createAuthApi(client);

    const res = await api.resendVerification({ email: 'alice@example.com' });

    assert.equal(res.message, 'Verification link sent');
    assert.deepEqual(calls, [
      {
        method: 'POST',
        url: '/auth/resend-verification',
        data: { email: 'alice@example.com' },
      },
    ]);
  });

  it('calls forgotPassword via POST /auth/forgot-password', async () => {
    const { client, calls } = createMockClient({
      'POST /auth/forgot-password': { message: 'Reset link sent' },
    });
    const api = createAuthApi(client);

    const res = await api.forgotPassword({ email: 'alice@example.com' });

    assert.equal(res.message, 'Reset link sent');
    assert.deepEqual(calls, [
      {
        method: 'POST',
        url: '/auth/forgot-password',
        data: { email: 'alice@example.com' },
      },
    ]);
  });

  it('calls resetPassword via POST /auth/reset-password', async () => {
    const { client, calls } = createMockClient({
      'POST /auth/reset-password': { message: 'Password has been reset successfully' },
    });
    const api = createAuthApi(client);

    const payload = {
      token: 'reset-tok',
      newPassword: 'newPassword123',
      confirmPassword: 'newPassword123',
    };
    const res = await api.resetPassword(payload);

    assert.equal(res.message, 'Password has been reset successfully');
    assert.deepEqual(calls, [
      { method: 'POST', url: '/auth/reset-password', data: payload },
    ]);
  });
});
