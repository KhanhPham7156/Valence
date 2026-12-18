import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  Budget,
  BudgetAlert,
  BudgetProgress,
  Category,
} from '../../../types/domain';
import {
  createBudgetsApi,
  type BudgetsHttpClient,
} from './budgetsApiCore.ts';

interface CapturedCall {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  config?: { params?: unknown };
  body?: unknown;
}

function createMockHttpClient(responses: Record<string, unknown> = {}) {
  const calls: CapturedCall[] = [];

  const client: BudgetsHttpClient = {
    async get<T>(url: string, config?: { params?: unknown }) {
      calls.push({ method: 'GET', url, config });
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

describe('budgetsApiCore', () => {
  it('calls list, getAlerts, getProgress, create, update (PUT), remove, and getExpenseCategories', async () => {
    const budget: Budget = {
      id: 12,
      userId: 1,
      categoryId: 4,
      categoryName: 'Groceries',
      name: 'Monthly Groceries',
      limitAmount: '5000000',
      spentAmount: '3200000',
      remainingAmount: '1800000',
      spentPercentage: '64',
      currencyCode: 'VND',
      period: 'MONTHLY',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      currentPeriodStart: '2026-12-01',
      currentPeriodEnd: '2026-12-31',
      daysRemaining: 13,
      isActive: true,
      createdAt: '2026-12-01T00:00:00',
      updatedAt: '2026-12-01T00:00:00',
    };

    const alert: BudgetAlert = {
      budgetId: 12,
      name: 'Monthly Groceries',
      categoryId: 4,
      categoryName: 'Groceries',
      period: 'MONTHLY',
      currencyCode: 'VND',
      limitAmount: '5000000',
      spentAmount: '4500000',
      remainingAmount: '500000',
      exceededAmount: '0',
      spentPercentage: '90',
      alertLevel: 'WARNING',
      thresholdPercentage: '80',
      message: 'Monthly Groceries has reached 90% of its limit',
      currentPeriodStart: '2026-12-01',
      currentPeriodEnd: '2026-12-31',
      daysRemaining: 13,
    };

    const progress: BudgetProgress = {
      budgetId: 12,
      name: 'Monthly Groceries',
      categoryId: 4,
      categoryName: 'Groceries',
      period: 'MONTHLY',
      currencyCode: 'VND',
      limitAmount: '5000000',
      spentAmount: '3200000',
      remainingAmount: '1800000',
      spentPercentage: '64',
      isOverBudget: false,
      isActive: true,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      currentPeriodStart: '2026-12-01',
      currentPeriodEnd: '2026-12-31',
      daysRemaining: 13,
    };

    const expenseCategory: Category = {
      id: 4,
      userId: null,
      name: 'Groceries',
      type: 'EXPENSE',
      icon: 'cart-outline',
      color: '#10B981',
      isDefault: true,
      parentId: null,
      subcategories: [],
      createdAt: '2026-12-01T00:00:00',
      updatedAt: '2026-12-01T00:00:00',
    };

    const updated = { ...budget, limitAmount: '6000000' };

    const { client, calls } = createMockHttpClient({
      'GET /budgets': [budget],
      'GET /budgets/alerts': [alert],
      'GET /budgets/12/progress': progress,
      'POST /budgets': budget,
      'PUT /budgets/12': updated,
      'DELETE /budgets/12': undefined,
      'GET /categories': [expenseCategory],
    });

    const api = createBudgetsApi(client);

    assert.deepEqual(await api.list(), [budget]);
    assert.deepEqual(await api.getAlerts(), [alert]);
    assert.deepEqual(await api.getProgress(12), progress);
    assert.deepEqual(
      await api.create({
        categoryId: 4,
        name: 'Monthly Groceries',
        limitAmount: '5000000',
        currencyCode: 'VND',
        period: 'MONTHLY',
        isActive: true,
      }),
      budget,
    );
    assert.deepEqual(
      await api.update(12, {
        categoryId: 4,
        name: 'Monthly Groceries',
        limitAmount: '6000000',
        currencyCode: 'VND',
        period: 'MONTHLY',
        isActive: true,
      }),
      updated,
    );
    await api.remove(12);
    assert.deepEqual(await api.getExpenseCategories(), [expenseCategory]);

    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /budgets',
        'GET /budgets/alerts',
        'GET /budgets/12/progress',
        'POST /budgets',
        'PUT /budgets/12',
        'DELETE /budgets/12',
        'GET /categories',
      ],
    );
    assert.deepEqual(calls[6].config, {
      params: { type: 'EXPENSE', tree: true },
    });
  });
});
