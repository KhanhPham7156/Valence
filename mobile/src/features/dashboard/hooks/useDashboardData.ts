import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import { useAuthStore } from '@/stores/authStore';
import type { AnalyticsPeriod } from '@/types/domain';

import { analyticsApi } from '../api/analyticsApi';
import {
  computeBalanceHistoryInterval,
  computeNetWorth,
  computePeriodDateRange,
  formatPeriodRangeLabel,
} from '../utils/dashboardFormatters';

export type DashboardPeriod = Extract<AnalyticsPeriod, 'WEEKLY' | 'MONTHLY' | 'YEARLY'>;

export const dashboardKeys = {
  analytics: ['analytics'] as const,
  summary: (period: AnalyticsPeriod) => ['analytics', 'summary', period] as const,
  comparison: (period: AnalyticsPeriod) => ['analytics', 'comparison', period] as const,
  categories: (startDate: string, endDate: string) =>
    ['analytics', 'categories', 'EXPENSE', startDate, endDate] as const,
  topCategories: (limit: number, startDate: string, endDate: string) =>
    ['analytics', 'top-categories', limit, startDate, endDate] as const,
  balanceHistory: (interval: AnalyticsPeriod, startDate: string, endDate: string) =>
    ['analytics', 'balance-history', interval, startDate, endDate] as const,
  accounts: ['accounts'] as const,
  budgetAlerts: ['budgets', 'alerts'] as const,
  recentTransactions: (size: number) => ['transactions', 'recent', size] as const,
};

const RECENT_TRANSACTIONS_LIMIT = 5;
const TOP_CATEGORIES_LIMIT = 5;

export function useDashboardData(period: DashboardPeriod) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const dateRange = useMemo(() => computePeriodDateRange(period), [period]);
  const historyInterval = useMemo(() => computeBalanceHistoryInterval(period), [period]);
  const rangeLabel = useMemo(
    () => formatPeriodRangeLabel(dateRange.startDate, dateRange.endDate),
    [dateRange.endDate, dateRange.startDate],
  );

  const accountsQuery = useQuery({
    queryKey: dashboardKeys.accounts,
    queryFn: () => analyticsApi.getAccounts(),
  });

  const summaryQuery = useQuery({
    queryKey: dashboardKeys.summary(period),
    queryFn: () => analyticsApi.getSummary({ period }),
  });

  const comparisonQuery = useQuery({
    queryKey: dashboardKeys.comparison(period),
    queryFn: () => analyticsApi.getComparison({ period }),
  });

  const categoryBreakdownQuery = useQuery({
    queryKey: dashboardKeys.categories(dateRange.startDate, dateRange.endDate),
    queryFn: () =>
      analyticsApi.getCategoryBreakdown({
        type: 'EXPENSE',
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
  });

  const topCategoriesQuery = useQuery({
    queryKey: dashboardKeys.topCategories(
      TOP_CATEGORIES_LIMIT,
      dateRange.startDate,
      dateRange.endDate,
    ),
    queryFn: () =>
      analyticsApi.getTopCategories({
        limit: TOP_CATEGORIES_LIMIT,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
  });

  const balanceHistoryQuery = useQuery({
    queryKey: dashboardKeys.balanceHistory(
      historyInterval,
      dateRange.startDate,
      dateRange.endDate,
    ),
    queryFn: () =>
      analyticsApi.getBalanceHistory({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        interval: historyInterval,
      }),
  });

  const budgetAlertsQuery = useQuery({
    queryKey: dashboardKeys.budgetAlerts,
    queryFn: () => analyticsApi.getBudgetAlerts(),
  });

  const recentTransactionsQuery = useQuery({
    queryKey: dashboardKeys.recentTransactions(RECENT_TRANSACTIONS_LIMIT),
    queryFn: () => analyticsApi.getRecentTransactions(RECENT_TRANSACTIONS_LIMIT),
  });

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const netWorth = useMemo(() => computeNetWorth(accounts), [accounts]);
  const activeAccountCount = useMemo(
    () => accounts.filter((account) => account.isActive).length,
    [accounts],
  );

  const currency =
    summaryQuery.data?.currencyCode ||
    balanceHistoryQuery.data?.currencyCode ||
    user?.defaultCurrency ||
    'VND';

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: dashboardKeys.analytics }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.accounts }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.budgetAlerts }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [queryClient]);

  return {
    user,
    currency,
    dateRange,
    rangeLabel,
    historyInterval,
    accounts,
    activeAccountCount,
    netWorth,
    summaryQuery,
    comparisonQuery,
    categoryBreakdownQuery,
    topCategoriesQuery,
    balanceHistoryQuery,
    budgetAlertsQuery,
    recentTransactionsQuery,
    accountsQuery,
    isRefreshing,
    refresh,
  };
}
