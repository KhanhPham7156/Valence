import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createAnalyticsApi,
  type AnalyticsHttpClient,
} from './analyticsApiCore.ts';

interface CapturedCall {
  url: string;
  params: unknown;
}

function createMockHttpClient(responses: Record<string, unknown>) {
  const calls: CapturedCall[] = [];

  const client: AnalyticsHttpClient = {
    async get<T>(url: string, config?: { params?: unknown }) {
      calls.push({ url, params: config?.params });
      return { data: responses[url] as T };
    },
  };

  return { client, calls };
}

describe('analyticsApiCore', () => {
  it('calls all 5 analytics endpoints with forwarded query params', async () => {
    const mockSummary = { period: 'MONTHLY', totalIncome: '5000', totalExpense: '2000' };
    const mockCategories = { type: 'EXPENSE', totalAmount: '2000', categories: [] };
    const mockHistory = { interval: 'DAILY', openingBalance: '1000', closingBalance: '4000', points: [] };
    const mockTop = { limit: 5, totalExpense: '2000', categories: [] };
    const mockComparison = { period: 'MONTHLY', transactionCountChange: 3 };

    const { client, calls } = createMockHttpClient({
      '/analytics/summary': mockSummary,
      '/analytics/categories': mockCategories,
      '/analytics/balance-history': mockHistory,
      '/analytics/top-categories': mockTop,
      '/analytics/comparison': mockComparison,
    });

    const api = createAnalyticsApi(client);

    const summary = await api.getSummary({ period: 'MONTHLY' });
    const categories = await api.getCategoryBreakdown({
      type: 'EXPENSE',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    const history = await api.getBalanceHistory({
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      interval: 'DAILY',
    });
    const top = await api.getTopCategories({
      limit: 5,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    const comparison = await api.getComparison({ period: 'MONTHLY' });

    assert.deepEqual(summary, mockSummary);
    assert.deepEqual(categories, mockCategories);
    assert.deepEqual(history, mockHistory);
    assert.deepEqual(top, mockTop);
    assert.deepEqual(comparison, mockComparison);

    assert.deepEqual(calls, [
      { url: '/analytics/summary', params: { period: 'MONTHLY' } },
      {
        url: '/analytics/categories',
        params: { type: 'EXPENSE', startDate: '2026-12-01', endDate: '2026-12-31' },
      },
      {
        url: '/analytics/balance-history',
        params: { startDate: '2026-12-01', endDate: '2026-12-31', interval: 'DAILY' },
      },
      {
        url: '/analytics/top-categories',
        params: { limit: 5, startDate: '2026-12-01', endDate: '2026-12-31' },
      },
      { url: '/analytics/comparison', params: { period: 'MONTHLY' } },
    ]);
  });

  it('calls supporting dashboard endpoints (/accounts, /budgets/alerts, /transactions)', async () => {
    const mockAccounts = [{ id: 1, name: 'Main Bank', currentBalance: '1500', isActive: true }];
    const mockAlerts = [{ budgetId: 10, alertLevel: 'WARNING', name: 'Dining' }];
    const mockPage = { content: [{ id: 99, amount: '50' }], totalElements: 1 };

    const { client, calls } = createMockHttpClient({
      '/accounts': mockAccounts,
      '/budgets/alerts': mockAlerts,
      '/transactions': mockPage,
    });

    const api = createAnalyticsApi(client);

    const accounts = await api.getAccounts();
    const alerts = await api.getBudgetAlerts();
    const recent = await api.getRecentTransactions();
    const customRecent = await api.getRecentTransactions(10);

    assert.deepEqual(accounts, mockAccounts);
    assert.deepEqual(alerts, mockAlerts);
    assert.deepEqual(recent, mockPage);
    assert.deepEqual(customRecent, mockPage);

    assert.deepEqual(calls, [
      { url: '/accounts', params: undefined },
      { url: '/budgets/alerts', params: undefined },
      {
        url: '/transactions',
        params: { page: 0, size: 5, sortBy: 'transactionDate', sortDir: 'desc' },
      },
      {
        url: '/transactions',
        params: { page: 0, size: 10, sortBy: 'transactionDate', sortDir: 'desc' },
      },
    ]);
  });
});
