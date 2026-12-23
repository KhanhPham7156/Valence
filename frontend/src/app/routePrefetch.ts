import type { QueryClient } from '@tanstack/react-query';
import { accountsApi } from '@/features/accounts/api/accountsApi';
import { budgetsApi } from '@/features/budgets/api/budgetsApi';
import { categoriesApi } from '@/features/categories/api/categoriesApi';
import { analyticsApi } from '@/features/dashboard/api/analyticsApi';
import { recurringApi } from '@/features/recurring/api/recurringApi';
import { transactionsApi } from '@/features/transactions/api/transactionsApi';
import {
  parseTransactionSearchParams,
  toTransactionQueryParams,
} from '@/features/transactions/utils/transactionFilters';
import { preloadRoute } from './routeLoaders';

interface PrefetchQuerySpec {
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
}

const DEFAULT_TRANSACTION_QUERY_PARAMS = toTransactionQueryParams(
  parseTransactionSearchParams(new URLSearchParams()),
);

const ROUTE_PREFETCH_QUERIES: Record<string, readonly PrefetchQuerySpec[]> = {
  '/': [
    { queryKey: ['accounts'], queryFn: accountsApi.getAccounts },
    {
      queryKey: ['analytics', 'summary', 'MONTHLY'],
      queryFn: () => analyticsApi.getSummary({ period: 'MONTHLY' }),
    },
    { queryKey: ['budgets', 'alerts'], queryFn: budgetsApi.getBudgetAlerts },
  ],
  '/transactions': [
    {
      queryKey: ['transactions', 'list', DEFAULT_TRANSACTION_QUERY_PARAMS],
      queryFn: () =>
        transactionsApi.getTransactions(DEFAULT_TRANSACTION_QUERY_PARAMS),
    },
    { queryKey: ['accounts'], queryFn: accountsApi.getAccounts },
    {
      queryKey: ['categories', 'tree'],
      queryFn: () => categoriesApi.getCategories({ tree: true }),
    },
    { queryKey: ['budgets'], queryFn: budgetsApi.getBudgets },
  ],
  '/accounts': [{ queryKey: ['accounts'], queryFn: accountsApi.getAccounts }],
  '/budgets': [
    { queryKey: ['budgets'], queryFn: budgetsApi.getBudgets },
    { queryKey: ['budgets', 'alerts'], queryFn: budgetsApi.getBudgetAlerts },
    {
      queryKey: ['categories', 'EXPENSE', true],
      queryFn: () =>
        categoriesApi.getCategories({ type: 'EXPENSE', tree: true }),
    },
  ],
  '/recurring': [
    {
      queryKey: ['recurring-transactions'],
      queryFn: () => recurringApi.getRecurringTransactions(),
    },
    { queryKey: ['accounts'], queryFn: accountsApi.getAccounts },
    {
      queryKey: ['categories', 'tree'],
      queryFn: () => categoriesApi.getCategories({ tree: true }),
    },
  ],
  '/categories': [
    {
      queryKey: ['categories', 'EXPENSE', true],
      queryFn: () =>
        categoriesApi.getCategories({ type: 'EXPENSE', tree: true }),
    },
    {
      queryKey: ['categories', 'tree'],
      queryFn: () => categoriesApi.getCategories({ tree: true }),
    },
  ],
};

export function prefetchRouteData(queryClient: QueryClient, path: string): void {
  const queries = ROUTE_PREFETCH_QUERIES[path];
  if (!queries) {
    return;
  }

  for (const spec of queries) {
    void queryClient.prefetchQuery({
      queryKey: spec.queryKey,
      queryFn: spec.queryFn,
    });
  }
}

export function prefetchRoute(queryClient: QueryClient, path: string): void {
  preloadRoute(path);
  prefetchRouteData(queryClient, path);
}
