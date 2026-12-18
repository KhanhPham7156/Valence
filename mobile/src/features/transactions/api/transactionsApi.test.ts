import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createTransactionsApi,
  type TransactionsHttpClient,
} from './transactionsApiCore.ts';

interface CapturedCall {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  params?: unknown;
  body?: unknown;
}

function createMockHttpClient(responses: Record<string, unknown> = {}) {
  const calls: CapturedCall[] = [];

  const client: TransactionsHttpClient = {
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

describe('transactionsApiCore', () => {
  it('lists transactions forwarding all JPA Specification params and stripping blank values', async () => {
    const mockPage = {
      content: [{ id: 1, amount: '120000', categoryType: 'EXPENSE' }],
      totalElements: 1,
      totalPages: 1,
      size: 20,
      number: 0,
      first: true,
      last: true,
    };

    const { client, calls } = createMockHttpClient({
      'GET /transactions': mockPage,
    });
    const api = createTransactionsApi(client);

    const result = await api.list({
      type: 'EXPENSE',
      accountId: 3,
      categoryId: 7,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      minAmount: '10000',
      maxAmount: '500000',
      search: '  coffee  ',
      page: 1,
      size: 20,
      sortBy: 'amount',
      sortDir: 'desc',
    });

    assert.deepEqual(result, mockPage);
    assert.deepEqual(calls, [
      {
        method: 'GET',
        url: '/transactions',
        params: {
          type: 'EXPENSE',
          accountId: 3,
          categoryId: 7,
          startDate: '2026-12-01',
          endDate: '2026-12-31',
          minAmount: '10000',
          maxAmount: '500000',
          search: 'coffee',
          page: 1,
          size: 20,
          sortBy: 'amount',
          sortDir: 'desc',
        },
      },
    ]);
  });

  it('omits empty string and undefined params when listing transactions', async () => {
    const { client, calls } = createMockHttpClient({
      'GET /transactions': { content: [], totalElements: 0 },
    });
    const api = createTransactionsApi(client);

    await api.list({
      search: '   ',
      startDate: '',
      endDate: undefined,
      minAmount: '  ',
      page: 0,
      size: 20,
    });

    assert.deepEqual(calls, [
      {
        method: 'GET',
        url: '/transactions',
        params: {
          page: 0,
          size: 20,
        },
      },
    ]);
  });

  it('supports getById, create, update, and remove endpoints', async () => {
    const tx = { id: 42, amount: '45.50', merchant: 'Highlands Coffee' };
    const updatedTx = { id: 42, amount: '50.00', merchant: 'Highlands Coffee' };

    const { client, calls } = createMockHttpClient({
      'GET /transactions/42': tx,
      'POST /transactions': tx,
      'PUT /transactions/42': updatedTx,
      'DELETE /transactions/42': undefined,
    });
    const api = createTransactionsApi(client);

    assert.deepEqual(await api.getById(42), tx);
    assert.deepEqual(
      await api.create({
        accountId: 1,
        categoryId: 2,
        amount: '45.50',
        merchant: 'Highlands Coffee',
        transactionDate: '2026-12-18',
      }),
      tx,
    );
    assert.deepEqual(
      await api.update(42, {
        accountId: 1,
        categoryId: 2,
        amount: '50.00',
        merchant: 'Highlands Coffee',
        transactionDate: '2026-12-18',
      }),
      updatedTx,
    );
    await api.remove(42);

    assert.equal(calls.length, 4);
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /transactions/42',
        'POST /transactions',
        'PUT /transactions/42',
        'DELETE /transactions/42',
      ],
    );
  });

  it('fetches supporting accounts and categories for transaction pickers', async () => {
    const mockAccounts = [{ id: 1, name: 'Main Bank' }];
    const mockCategories = [{ id: 10, name: 'Food', type: 'EXPENSE' }];

    const { client, calls } = createMockHttpClient({
      'GET /accounts': mockAccounts,
      'GET /categories': mockCategories,
    });
    const api = createTransactionsApi(client);

    assert.deepEqual(await api.getAccounts(), mockAccounts);
    assert.deepEqual(await api.getCategories({ type: 'EXPENSE' }), mockCategories);

    assert.deepEqual(calls, [
      { method: 'GET', url: '/accounts', params: undefined },
      { method: 'GET', url: '/categories', params: { type: 'EXPENSE' } },
    ]);
  });
});
