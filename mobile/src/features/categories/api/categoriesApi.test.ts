import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createCategoriesApi,
  type CategoriesHttpClient,
} from './categoriesApiCore.ts';

interface CapturedCall {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  url: string;
  params?: unknown;
  body?: unknown;
}

function createMockHttpClient(responses: Record<string, unknown> = {}) {
  const calls: CapturedCall[] = [];

  const client: CategoriesHttpClient = {
    async get<T>(url: string, config?: { params?: unknown }) {
      calls.push({ method: 'GET', url, params: config?.params });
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

describe('categoriesApiCore', () => {
  it('calls list (with type & tree), create, update (PATCH), and remove endpoints', async () => {
    const category = {
      id: 12,
      name: 'Coffee',
      type: 'EXPENSE',
      isDefault: false,
      parentId: 2,
    };
    const updated = { ...category, name: 'Specialty Coffee' };

    const { client, calls } = createMockHttpClient({
      'GET /categories': [category],
      'POST /categories': category,
      'PATCH /categories/12': updated,
      'DELETE /categories/12': undefined,
    });

    const api = createCategoriesApi(client);

    assert.deepEqual(
      await api.list({ type: 'EXPENSE', tree: true }),
      [category],
    );
    assert.deepEqual(
      await api.create({
        name: 'Coffee',
        type: 'EXPENSE',
        parent_category_id: 2,
        color: '#F59E0B',
      }),
      category,
    );
    assert.deepEqual(
      await api.update(12, { name: 'Specialty Coffee', parent_category_id: 2 }),
      updated,
    );
    await api.remove(12);

    assert.deepEqual(calls, [
      { method: 'GET', url: '/categories', params: { type: 'EXPENSE', tree: true } },
      {
        method: 'POST',
        url: '/categories',
        body: {
          name: 'Coffee',
          type: 'EXPENSE',
          parent_category_id: 2,
          color: '#F59E0B',
        },
      },
      {
        method: 'PATCH',
        url: '/categories/12',
        body: { name: 'Specialty Coffee', parent_category_id: 2 },
      },
      { method: 'DELETE', url: '/categories/12' },
    ]);
  });
});
