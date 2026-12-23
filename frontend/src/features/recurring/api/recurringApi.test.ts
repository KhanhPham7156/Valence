import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createRecurringApi,
  type RecurringHttpClient,
} from './recurringApiCore.ts';

interface CapturedCall {
  method: string;
  url: string;
  data?: unknown;
  params?: unknown;
}

function createMockClient(responses: Record<string, unknown>) {
  const calls: CapturedCall[] = [];

  const client: RecurringHttpClient = {
    async get<T>(url: string, config?: { params?: unknown }) {
      calls.push({ method: 'GET', url, params: config?.params });
      return { data: responses[`GET ${url}`] as T };
    },
    async post<T>(url: string, data?: unknown) {
      calls.push({ method: 'POST', url, data });
      return { data: responses[`POST ${url}`] as T };
    },
    async put<T>(url: string, data?: unknown) {
      calls.push({ method: 'PUT', url, data });
      return { data: responses[`PUT ${url}`] as T };
    },
    async delete<T = void>(url: string) {
      calls.push({ method: 'DELETE', url });
      return { data: responses[`DELETE ${url}`] as T };
    },
  };

  return { client, calls };
}

describe('createRecurringApi', () => {
  it('fetches recurring transactions via GET /recurring-transactions with optional isActive param', async () => {
    const { client, calls } = createMockClient({
      'GET /recurring-transactions': [],
    });
    const api = createRecurringApi(client);

    await api.getRecurringTransactions();
    await api.getRecurringTransactions({ isActive: true });
    await api.getRecurringTransactions({ isActive: false });

    assert.deepEqual(calls, [
      { method: 'GET', url: '/recurring-transactions', params: undefined },
      { method: 'GET', url: '/recurring-transactions', params: { isActive: true } },
      { method: 'GET', url: '/recurring-transactions', params: { isActive: false } },
    ]);
  });

  it('creates, updates (PUT), and deletes recurring transactions', async () => {
    const { client, calls } = createMockClient({
      'POST /recurring-transactions': { id: 10 },
      'PUT /recurring-transactions/10': { id: 10 },
      'DELETE /recurring-transactions/10': undefined,
    });
    const api = createRecurringApi(client);

    const createPayload = {
      accountId: 1,
      categoryId: 2,
      amount: '500000.00',
      frequency: 'MONTHLY' as const,
      startDate: '2026-12-01',
    };
    const updatePayload = {
      ...createPayload,
      isActive: false,
    };

    const created = await api.createRecurringTransaction(createPayload);
    const updated = await api.updateRecurringTransaction(10, updatePayload);
    await api.deleteRecurringTransaction(10);

    assert.equal(created.id, 10);
    assert.equal(updated.id, 10);
    assert.deepEqual(calls, [
      { method: 'POST', url: '/recurring-transactions', data: createPayload },
      { method: 'PUT', url: '/recurring-transactions/10', data: updatePayload },
      { method: 'DELETE', url: '/recurring-transactions/10' },
    ]);
  });
});
