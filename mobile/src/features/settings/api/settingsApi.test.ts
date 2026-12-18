import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createSettingsApi,
  type SettingsHttpClient,
} from './settingsApiCore.ts';

interface CapturedCall {
  method: 'GET' | 'PATCH' | 'DELETE';
  url: string;
  body?: unknown;
}

function createMockHttpClient(responses: Record<string, unknown> = {}) {
  const calls: CapturedCall[] = [];

  const client: SettingsHttpClient = {
    async get<T>(url: string) {
      calls.push({ method: 'GET', url });
      return { data: responses[`GET ${url}`] as T };
    },
    async patch<T>(url: string, body?: unknown) {
      calls.push({ method: 'PATCH', url, body });
      return { data: responses[`PATCH ${url}`] as T };
    },
    async delete<T>(url: string) {
      calls.push({ method: 'DELETE', url });
      return { data: responses[`DELETE ${url}`] as T };
    },
  };

  return { client, calls };
}

describe('settingsApiCore', () => {
  it('calls updateProfile, changePassword, listSessions, and revokeSession with expected endpoints', async () => {
    const updatedUser = {
      id: 1,
      email: 'alex@example.com',
      username: 'alex',
      fullName: 'Alex Nguyen',
      phoneNumber: '+84901234567',
      avatarUrl: 'https://example.com/avatar.png',
      defaultCurrency: 'USD',
      language: 'en',
      timezone: 'Asia/Ho_Chi_Minh',
      role: 'USER',
      emailVerified: true,
      isActive: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-06-01T10:00:00Z',
    };

    const sessions = [
      {
        id: 12,
        deviceName: 'iPhone 15 Pro',
        userAgent: 'Valence/1.0 iOS',
        ipAddress: '192.168.1.10',
        createdAt: '2026-06-01T09:00:00Z',
        expiresAt: '2026-06-08T09:00:00Z',
      },
    ];

    const { client, calls } = createMockHttpClient({
      'PATCH /users/me': updatedUser,
      'PATCH /users/me/change-password': updatedUser,
      'GET /auth/sessions': sessions,
      'DELETE /auth/sessions/12': undefined,
    });

    const api = createSettingsApi(client);

    const profilePayload = {
      fullName: 'Alex Nguyen',
      defaultCurrency: 'USD',
    };
    const passwordPayload = {
      currentPassword: 'oldPassword1',
      newPassword: 'newPassword1',
      confirmPassword: 'newPassword1',
    };

    assert.deepEqual(await api.updateProfile(profilePayload), updatedUser);
    assert.deepEqual(await api.changePassword(passwordPayload), updatedUser);
    assert.deepEqual(await api.listSessions(), sessions);
    await api.revokeSession(12);

    assert.deepEqual(calls, [
      { method: 'PATCH', url: '/users/me', body: profilePayload },
      {
        method: 'PATCH',
        url: '/users/me/change-password',
        body: passwordPayload,
      },
      { method: 'GET', url: '/auth/sessions' },
      { method: 'DELETE', url: '/auth/sessions/12' },
    ]);
  });

  it('propagates HTTP client errors without swallowing them', async () => {
    const client: SettingsHttpClient = {
      async get() {
        throw new Error('Network failure');
      },
      async patch() {
        throw { status: 401, message: 'Bad credentials' };
      },
      async delete() {
        throw new Error('Not found');
      },
    };

    const api = createSettingsApi(client);

    await assert.rejects(() => api.listSessions(), /Network failure/);
    await assert.rejects(
      () =>
        api.changePassword({
          currentPassword: 'wrong123',
          newPassword: 'newPassword1',
          confirmPassword: 'newPassword1',
        }),
      (err: unknown) =>
        typeof err === 'object' &&
        err !== null &&
        (err as { status?: number }).status === 401,
    );
    await assert.rejects(() => api.revokeSession(99), /Not found/);
  });
});
