import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { getButtonClasses } from '@/components/ui/buttonStyles';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonText } from '@/components/ui/Skeleton';
import { accountsApi } from '@/features/accounts/api/accountsApi';
import { budgetsApi } from '@/features/budgets/api/budgetsApi';
import { transactionsApi } from '@/features/transactions/api/transactionsApi';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatSignedMoney, toDecimal } from '@/lib/money';
import { useAuthStore } from '@/stores/authStore';
import type { AnalyticsPeriod } from '@/types/domain';
import { analyticsApi } from '../api/analyticsApi';
import { AccountsStrip } from '../components/AccountsStrip';
import { BalanceHistoryChart } from '../components/BalanceHistoryChart';
import { KpiStrip } from '../components/KpiStrip';
import { SpendingMixCard } from '../components/SpendingMixCard';
import { TopCategoriesCard } from '../components/TopCategoriesCard';
import { computePeriodDateRange } from '../utils/dashboardFormatters';

const PERIOD_OPTIONS: { value: AnalyticsPeriod; labelKey: TranslationKey }[] = [
  { value: 'DAILY', labelKey: 'common.daily' },
  { value: 'WEEKLY', labelKey: 'common.weekly' },
  { value: 'MONTHLY', labelKey: 'common.monthly' },
  { value: 'YEARLY', labelKey: 'common.yearly' },
];

function formatPeriodRangeLabel(
  startDate: string,
  endDate: string,
  locale: string,
): string {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startDate} – ${endDate}`;
  }
  const fullFmt = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (startDate === endDate) {
    return fullFmt.format(start);
  }
  if (start.getFullYear() === end.getFullYear()) {
    const shortFmt = new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
    });
    return `${shortFmt.format(start)} – ${fullFmt.format(end)}`;
  }
  return `${fullFmt.format(start)} – ${fullFmt.format(end)}`;
}

export function DashboardPage() {
  const { t, locale } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const defaultCurrency = user?.defaultCurrency ?? user?.currency ?? 'VND';
  const [period, setPeriod] = useState<AnalyticsPeriod>('MONTHLY');

  const dateRange = useMemo(() => computePeriodDateRange(period), [period]);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.getAccounts,
  });

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary', period],
    queryFn: () => analyticsApi.getSummary({ period }),
  });

  const comparisonQuery = useQuery({
    queryKey: ['analytics', 'comparison', period],
    queryFn: () => analyticsApi.getComparison({ period }),
  });

  const categoryAnalyticsQuery = useQuery({
    queryKey: ['analytics', 'categories', 'EXPENSE', dateRange.startDate, dateRange.endDate],
    queryFn: () =>
      analyticsApi.getCategoryBreakdown({
        type: 'EXPENSE',
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
  });

  const topCategoriesQuery = useQuery({
    queryKey: ['analytics', 'top-categories', 5, dateRange.startDate, dateRange.endDate],
    queryFn: () =>
      analyticsApi.getTopCategories({
        limit: 5,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
  });

  const alertsQuery = useQuery({
    queryKey: ['budgets', 'alerts'],
    queryFn: budgetsApi.getBudgetAlerts,
  });

  const recentTransactionsQuery = useQuery({
    queryKey: ['transactions', 'recent', 5],
    queryFn: () =>
      transactionsApi.getTransactions({
        page: 0,
        size: 5,
        sortBy: 'transactionDate',
        sortDir: 'desc',
      }),
  });

  const accounts = accountsQuery.data ?? [];
  const activeCurrency = summaryQuery.data?.currencyCode || defaultCurrency;
  const alerts = alertsQuery.data ?? [];
  const hasExceededAlert = alerts.some((alert) => alert.alertLevel === 'EXCEEDED');

  return (
    <div className="min-w-0 space-y-6">
      {/* Page Header & Top Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t('dashboard.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('dashboard.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {alerts.length > 0 && (
            <Link
              to="/budgets"
              className="inline-flex items-center gap-1.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Badge
                variant={hasExceededAlert ? 'expense' : 'warning'}
                icon={<AlertTriangle className="size-3.5" />}
                className="min-h-9 px-3 py-1.5 text-xs hover:opacity-90"
              >
                {t(
                  alerts.length === 1
                    ? 'dashboard.budgetAlertSingular'
                    : 'dashboard.budgetAlertPlural',
                  { count: alerts.length },
                )}
              </Badge>
            </Link>
          )}

          <Link
            to="/transactions?new=1"
            className={getButtonClasses({ variant: 'primary', size: 'md' })}
          >
            <Plus className="size-4 shrink-0" aria-hidden="true" />
            {t('dashboard.addTransaction')}
          </Link>
        </div>
      </div>

      {/* Period Switcher & Active Date Range */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="group"
          aria-label={t('dashboard.periodAria')}
          className="inline-flex w-fit rounded-md border border-border bg-card p-1"
        >
          {PERIOD_OPTIONS.map((option) => {
            const isActive = period === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setPeriod(option.value)}
                className={`min-h-11 sm:min-h-9 rounded-sm px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  isActive
                    ? 'bg-accent text-on-accent shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t(option.labelKey)}
              </button>
            );
          })}
        </div>
        <span className="mono-num text-xs font-medium text-muted-foreground">
          {formatPeriodRangeLabel(dateRange.startDate, dateRange.endDate, locale)}
        </span>
      </div>

      {/* KPI Strip: Net Worth + Income + Expenses */}
      <KpiStrip
        accounts={accounts}
        summary={summaryQuery.data}
        comparison={comparisonQuery.data}
        period={period}
        currency={activeCurrency}
        isLoading={
          accountsQuery.isLoading ||
          summaryQuery.isLoading ||
          comparisonQuery.isLoading
        }
        isError={accountsQuery.isError && summaryQuery.isError}
        onRetry={() => {
          void accountsQuery.refetch();
          void summaryQuery.refetch();
          void comparisonQuery.refetch();
        }}
      />

      {/* Accounts Strip */}
      <AccountsStrip
        accounts={accounts}
        defaultCurrency={defaultCurrency}
        isLoading={accountsQuery.isLoading}
        isError={accountsQuery.isError}
        onRetry={() => void accountsQuery.refetch()}
      />

      {/* Balance History Curve */}
      <BalanceHistoryChart
        accounts={accounts}
        defaultCurrency={defaultCurrency}
      />

      {/* Spending Mix & Top Categories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SpendingMixCard
          analytics={categoryAnalyticsQuery.data}
          summary={summaryQuery.data}
          currency={activeCurrency}
          isLoading={categoryAnalyticsQuery.isLoading}
          isError={categoryAnalyticsQuery.isError}
          onRetry={() => void categoryAnalyticsQuery.refetch()}
        />

        <TopCategoriesCard
          topCategories={topCategoriesQuery.data}
          currency={activeCurrency}
          isLoading={topCategoriesQuery.isLoading}
          isError={topCategoriesQuery.isError}
          onRetry={() => void topCategoriesQuery.refetch()}
        />
      </div>

      {/* Recent Transactions Preview */}
      <Card>
        <CardHeader className="items-center">
          <div>
            <CardTitle>{t('dashboard.recentTitle')}</CardTitle>
            <CardDescription>{t('dashboard.recentSubtitle')}</CardDescription>
          </div>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-sm"
          >
            {t('dashboard.viewAll')}
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </CardHeader>

        {recentTransactionsQuery.isLoading ? (
          <SkeletonText lines={5} />
        ) : recentTransactionsQuery.isError ? (
          <EmptyState
            variant="error"
            title={t('dashboard.recentErrorTitle')}
            description={t('dashboard.recentErrorDesc')}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void recentTransactionsQuery.refetch()}
              >
                {t('common.retry')}
              </Button>
            }
          />
        ) : !recentTransactionsQuery.data?.content.length ? (
          <EmptyState
            title={t('dashboard.recentEmptyTitle')}
            description={t('dashboard.recentEmptyDesc')}
            action={
              <Link
                to="/transactions?new=1"
                className={getButtonClasses({ variant: 'primary', size: 'sm' })}
              >
                <Plus className="size-4 shrink-0" aria-hidden="true" />
                {t('dashboard.addTransaction')}
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {recentTransactionsQuery.data.content.map((tx) => {
              const isIncome = tx.categoryType === 'INCOME';
              const signedAmount = isIncome
                ? toDecimal(tx.amount)
                : toDecimal(tx.amount).negated();
              const txCurrency = tx.currencyCode || defaultCurrency;

              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-md ${
                        isIncome
                          ? 'bg-income-subtle text-income'
                          : 'bg-expense-subtle text-expense'
                      }`}
                      aria-hidden="true"
                    >
                      {isIncome ? (
                        <ArrowUpRight className="size-4" />
                      ) : (
                        <ArrowDownRight className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-card-foreground">
                        {tx.merchant || tx.description || tx.categoryName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {tx.categoryName} · {tx.accountName} ·{' '}
                        <span className="mono-num">
                          {tx.transactionDate.slice(0, 10)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`mono-num shrink-0 font-semibold ${
                      isIncome ? 'text-income' : 'text-expense'
                    }`}
                  >
                    {formatSignedMoney(signedAmount, txCurrency)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
