import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAdminApi, type AdminHttpClient } from './adminApiCore.ts';

interface CapturedCall {
  method: string;
  url: string;
  data?: unknown;
  params?: unknown;
}

function createMockClient(responses: Record<string, unknown>) {
  const calls: CapturedCall[] = [];

  const client: AdminHttpClient = {
    async get<T>(url: string, config?: { params?: unknown }) {
      calls.push({ method: 'GET', url, params: config?.params });
      return { data: responses[`GET ${url}`] as T };
    },
    async post<T>(url: string, data?: unknown, config?: { params?: unknown }) {
      calls.push({ method: 'POST', url, data, params: config?.params });
      return { data: responses[`POST ${url}`] as T };
    },
    async put<T = void>(url: string, data?: unknown) {
      calls.push({ method: 'PUT', url, data });
      return { data: responses[`PUT ${url}`] as T };
    },
    async patch<T>(url: string, data?: unknown) {
      calls.push({ method: 'PATCH', url, data });
      return { data: responses[`PATCH ${url}`] as T };
    },
    async delete<T = void>(url: string) {
      calls.push({ method: 'DELETE', url });
      return { data: responses[`DELETE ${url}`] as T };
    },
  };

  return { client, calls };
}

describe('createAdminApi', () => {
  it('calls unlockUser via PUT /admin/users/{id}/unlock', async () => {
    const { client, calls } = createMockClient({
      'PUT /admin/users/7/unlock': undefined,
    });
    const api = createAdminApi(client);

    await api.unlockUser(7);

    assert.deepEqual(calls, [
      { method: 'PUT', url: '/admin/users/7/unlock', data: undefined },
    ]);
  });

  it('calls getAuditLogs via GET /admin/audit-logs with filter and paging params', async () => {
    const mockPage = {
      content: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
      empty: true,
    };
    const { client, calls } = createMockClient({
      'GET /admin/audit-logs': mockPage,
    });
    const api = createAdminApi(client);

    const res = await api.getAuditLogs({
      userId: 42,
      eventType: 'ACCOUNT_LOCKED',
      page: 1,
      size: 20,
    });

    assert.equal(res.totalElements, 0);
    assert.deepEqual(calls, [
      {
        method: 'GET',
        url: '/admin/audit-logs',
        params: {
          userId: 42,
          eventType: 'ACCOUNT_LOCKED',
          page: 1,
          size: 20,
        },
      },
    ]);
  });
});
