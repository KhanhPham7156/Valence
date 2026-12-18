import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createAccountsApi,
  type AccountsHttpClient,
} from './accountsApiCore.ts';

interface CapturedCall {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  url: string;
  body?: unknown;
}

function createMockHttpClient(responses: Record<string, unknown> = {}) {
  const calls: CapturedCall[] = [];

  const client: AccountsHttpClient = {
    async get<T>(url: string) {
      calls.push({ method: 'GET', url });
      return { data: responses[`GET ${url}`] as T };
    },
    async post<T>(url: string, body?: unknown) {
      calls.push({ method: 'POST', url, body });
      return { data: responses[`POST ${url}`] as T };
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

describe('accountsApiCore', () => {
  it('calls list, getById, create, update (PATCH), and remove endpoints', async () => {
    const account = {
      id: 5,
      name: 'Main Checking',
      type: 'BANK',
      currencyCode: 'USD',
      initialBalance: '1000',
      currentBalance: '1250.50',
      isActive: true,
    };
    const updated = { ...account, name: 'Primary Checking' };

    const { client, calls } = createMockHttpClient({
      'GET /accounts': [account],
      'GET /accounts/5': account,
      'POST /accounts': account,
      'PATCH /accounts/5': updated,
      'DELETE /accounts/5': undefined,
    });

    const api = createAccountsApi(client);

    assert.deepEqual(await api.list(), [account]);
    assert.deepEqual(await api.getById(5), account);
    assert.deepEqual(
      await api.create({
        name: 'Main Checking',
        type: 'BANK',
        currencyCode: 'USD',
        initialBalance: '1000',
      }),
      account,
    );
    assert.deepEqual(
      await api.update(5, { name: 'Primary Checking' }),
      updated,
    );
    await api.remove(5);

    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /accounts',
        'GET /accounts/5',
        'POST /accounts',
        'PATCH /accounts/5',
        'DELETE /accounts/5',
      ],
    );
  });
});
