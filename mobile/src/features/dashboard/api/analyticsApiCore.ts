import type { PageResponse } from '../../../types/api';
import type {
  Account,
  AnalyticsSummary,
  AnalyticsSummaryParams,
  BalanceHistory,
  BalanceHistoryParams,
  BudgetAlert,
  CategoryAnalytics,
  CategoryAnalyticsParams,
  PeriodComparison,
  PeriodComparisonParams,
  TopCategories,
  TopCategoriesParams,
  Transaction,
} from '../../../types/domain';

export interface AnalyticsHttpClient {
  get: <T>(url: string, config?: { params?: unknown }) => Promise<{ data: T }>;
}

export function createAnalyticsApi(httpClient: AnalyticsHttpClient) {
  return {
    async getSummary(params?: AnalyticsSummaryParams): Promise<AnalyticsSummary> {
      const { data } = await httpClient.get<AnalyticsSummary>('/analytics/summary', {
        params,
      });
      return data;
    },

    async getCategoryBreakdown(
      params?: CategoryAnalyticsParams,
    ): Promise<CategoryAnalytics> {
      const { data } = await httpClient.get<CategoryAnalytics>('/analytics/categories', {
        params,
      });
      return data;
    },

    async getBalanceHistory(
      params?: BalanceHistoryParams,
    ): Promise<BalanceHistory> {
      const { data } = await httpClient.get<BalanceHistory>(
        '/analytics/balance-history',
        { params },
      );
      return data;
    },

    async getTopCategories(params?: TopCategoriesParams): Promise<TopCategories> {
      const { data } = await httpClient.get<TopCategories>('/analytics/top-categories', {
        params,
      });
      return data;
    },

    async getComparison(
      params?: PeriodComparisonParams,
    ): Promise<PeriodComparison> {
      const { data } = await httpClient.get<PeriodComparison>('/analytics/comparison', {
        params,
      });
      return data;
    },

    async getAccounts(): Promise<Account[]> {
      const { data } = await httpClient.get<Account[]>('/accounts');
      return data;
    },

    async getBudgetAlerts(): Promise<BudgetAlert[]> {
      const { data } = await httpClient.get<BudgetAlert[]>('/budgets/alerts');
      return data;
    },

    async getRecentTransactions(size = 5): Promise<PageResponse<Transaction>> {
      const { data } = await httpClient.get<PageResponse<Transaction>>('/transactions', {
        params: {
          page: 0,
          size,
          sortBy: 'transactionDate',
          sortDir: 'desc',
        },
      });
      return data;
    },
  };
}

export type AnalyticsApi = ReturnType<typeof createAnalyticsApi>;
