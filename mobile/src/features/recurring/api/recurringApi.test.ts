import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createRecurringApi,
  type RecurringHttpClient,
} from './recurringApiCore.ts';

interface CapturedCall {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  params?: unknown;
  body?: unknown;
}

function createMockHttpClient(responses: Record<string, unknown> = {}) {
  const calls: CapturedCall[] = [];

  const client: RecurringHttpClient = {
    async get<T>(url: string, config?: { params?: unknown }) {
      calls.push({ method: 'GET', url, params: config?.params });
      return { data: responses[`GET ${url}`] as T };
    },
    async post<T>(url: string, body?: unknown) {
      calls.push({ method: 'POST', url, body });
      return { data: responses[`POST ${url}`] as T };
    },
    async put<T>(url: string, body?: unknown) {
      calls.push({ method: 'PUT', url, body });
      return { data: responses[`PUT ${url}`] as T };
    },
    async delete<T>(url: string) {
      calls.push({ method: 'DELETE', url });
      return { data: responses[`DELETE ${url}`] as T };
    },
  };

  return { client, calls };
}

describe('recurringApiCore', () => {
  it('lists all recurring transactions omitting isActive query param when undefined', async () => {
    const mockList = [{ id: 1, frequency: 'MONTHLY', isActive: true }];
    const { client, calls } = createMockHttpClient({
      'GET /recurring-transactions': mockList,
    });
    const api = createRecurringApi(client);

    const result = await api.list();
    assert.deepEqual(result, mockList);

    await api.list({});
    await api.list({ isActive: undefined });

    assert.deepEqual(calls, [
      { method: 'GET', url: '/recurring-transactions', params: undefined },
      { method: 'GET', url: '/recurring-transactions', params: undefined },
      { method: 'GET', url: '/recurring-transactions', params: undefined },
    ]);
  });

  it('forwards boolean isActive filter when listing active or paused schedules', async () => {
    const { client, calls } = createMockHttpClient({
      'GET /recurring-transactions': [],
    });
    const api = createRecurringApi(client);

    await api.list({ isActive: true });
    await api.list({ isActive: false });

    assert.deepEqual(calls, [
      {
        method: 'GET',
        url: '/recurring-transactions',
        params: { isActive: true },
      },
      {
        method: 'GET',
        url: '/recurring-transactions',
        params: { isActive: false },
      },
    ]);
  });

  it('supports create, update, and remove endpoints', async () => {
    const created = { id: 9, amount: '500000', frequency: 'MONTHLY', isActive: true };
    const updated = { id: 9, amount: '550000', frequency: 'WEEKLY', isActive: false };

    const { client, calls } = createMockHttpClient({
      'POST /recurring-transactions': created,
      'PUT /recurring-transactions/9': updated,
      'DELETE /recurring-transactions/9': undefined,
    });
    const api = createRecurringApi(client);

    assert.deepEqual(
      await api.create({
        accountId: 1,
        categoryId: 2,
        amount: '500000',
        frequency: 'MONTHLY',
        isActive: true,
      }),
      created,
    );

    assert.deepEqual(
      await api.update(9, {
        accountId: 1,
        categoryId: 2,
        amount: '550000',
        frequency: 'WEEKLY',
        endDate: null,
        isActive: false,
      }),
      updated,
    );

    await api.remove(9);

    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'POST /recurring-transactions',
        'PUT /recurring-transactions/9',
        'DELETE /recurring-transactions/9',
      ],
    );
  });

  it('fetches supporting accounts and categories for schedule pickers', async () => {
    const mockAccounts = [{ id: 1, name: 'Checking' }];
    const mockCategories = [{ id: 4, name: 'Rent', type: 'EXPENSE' }];

    const { client, calls } = createMockHttpClient({
      'GET /accounts': mockAccounts,
      'GET /categories': mockCategories,
    });
    const api = createRecurringApi(client);

    assert.deepEqual(await api.getAccounts(), mockAccounts);
    assert.deepEqual(await api.getCategories({ type: 'EXPENSE' }), mockCategories);

    assert.deepEqual(calls, [
      { method: 'GET', url: '/accounts', params: undefined },
      { method: 'GET', url: '/categories', params: { type: 'EXPENSE' } },
    ]);
  });
});
