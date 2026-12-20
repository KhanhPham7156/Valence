import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatMoney, formatSignedMoney, toDecimal } from '@/lib/money';
import type {
  Account,
  AnalyticsPeriod,
  BalanceHistoryPoint,
} from '@/types/domain';
import { analyticsApi } from '../api/analyticsApi';

export interface BalanceHistoryChartProps {
  accounts: Account[];
  defaultCurrency: string;
}

const INTERVAL_OPTIONS: { value: AnalyticsPeriod; labelKey: TranslationKey }[] = [
  { value: 'DAILY', labelKey: 'common.daily' },
  { value: 'WEEKLY', labelKey: 'common.weekly' },
  { value: 'MONTHLY', labelKey: 'common.monthly' },
  { value: 'YEARLY', labelKey: 'common.yearly' },
];

interface ChartDatum {
  date: string;
  balanceNum: number;
  raw: BalanceHistoryPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
  currency: string;
}

function BalanceTooltip({ active, payload, currency }: CustomTooltipProps) {
  const { t } = useTranslation();

  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload.raw;
  if (!point) {
    return null;
  }

  return (
    <div className="rounded-md border border-border bg-card px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-semibold text-card-foreground">{point.date}</p>
      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{t('dashboard.balance')}</span>
          <span className="mono-num font-semibold text-foreground">
            {formatMoney(point.balance, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{t('common.income')}</span>
          <span className="mono-num font-medium text-income">
            {formatSignedMoney(point.income, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{t('common.expense')}</span>
          <span className="mono-num font-medium text-expense">
            {formatSignedMoney(toDecimal(point.expense).negated(), currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border pt-1">
          <span className="text-muted-foreground">{t('dashboard.netChange')}</span>
          <span className="mono-num font-semibold text-foreground">
            {formatSignedMoney(point.netChange, currency)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function BalanceHistoryChart({
  accounts,
  defaultCurrency,
}: BalanceHistoryChartProps) {
  const { t, locale } = useTranslation();
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [interval, setInterval] = useState<AnalyticsPeriod>('MONTHLY');

  const accountIdParam =
    selectedAccountId === 'all' ? undefined : Number(selectedAccountId);

  const {
    data: history,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['analytics', 'balance-history', accountIdParam ?? 'all', interval],
    queryFn: () =>
      analyticsApi.getBalanceHistory({
        accountId: accountIdParam,
        interval,
      }),
  });

  const currency = history?.currencyCode || defaultCurrency;

  const chartData: ChartDatum[] = useMemo(() => {
    if (!history?.points) return [];
    return history.points.map((point) => ({
      date: point.date,
      balanceNum: toDecimal(point.balance).toNumber(),
      raw: point,
    }));
  }, [history?.points]);

  const accountOptions = useMemo(
    () => [
      { value: 'all', label: t('dashboard.allAccounts') },
      ...accounts
        .filter((account) => account.isActive)
        .map((account) => ({
          value: String(account.id),
          label: account.name,
        })),
    ],
    [accounts, t],
  );

  return (
    <Card>
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{t('dashboard.balanceHistoryTitle')}</CardTitle>
          <CardDescription>
            {history
              ? t('dashboard.balanceHistoryDesc', {
                  account: history.accountName ?? t('dashboard.allAccounts'),
                  start: history.startDate,
                  end: history.endDate,
                })
              : t('dashboard.balanceHistoryFallbackDesc')}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label={t('dashboard.accountScopeAria')}
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            options={accountOptions}
            wrapperClassName="w-44"
          />
          <div
            role="group"
            aria-label={t('dashboard.intervalAria')}
            className="inline-flex rounded-md border border-border bg-muted/60 p-0.5"
          >
            {INTERVAL_OPTIONS.map((opt) => {
              const active = interval === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setInterval(opt.value)}
                  className={`min-h-11 sm:min-h-9 rounded-sm px-2.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    active
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      </CardHeader>

      {history && (
        <div className="mb-4 grid grid-cols-1 gap-2 rounded-md border border-border bg-muted/35 p-3 text-xs sm:grid-cols-3">
          <div>
            <span className="text-muted-foreground">{t('dashboard.openingBalance')}</span>
            <p className="mono-num mt-0.5 font-semibold text-foreground">
              {formatMoney(history.openingBalance, currency)}
            </p>
          </div>
          <div>
            <span className="text-muted-foreground">{t('dashboard.closingBalance')}</span>
            <p className="mono-num mt-0.5 font-semibold text-foreground">
              {formatMoney(history.closingBalance, currency)}
            </p>
          </div>
          <div>
            <span className="text-muted-foreground">{t('dashboard.netChange')}</span>
            <p
              className={`mono-num mt-0.5 font-semibold ${
                toDecimal(history.netChange).isPositive()
                  ? 'text-income'
                  : toDecimal(history.netChange).isNegative()
                    ? 'text-expense'
                    : 'text-foreground'
              }`}
            >
              {formatSignedMoney(history.netChange, currency)}
            </p>
          </div>
        </div>
      )}

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <EmptyState
          variant="error"
          title={t('dashboard.balanceHistoryErrorTitle')}
          description={t('dashboard.balanceHistoryErrorDesc')}
          action={
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : chartData.length === 0 ? (
        <EmptyState
          title={t('dashboard.balanceHistoryEmptyTitle')}
          description={t('dashboard.balanceHistoryEmptyDesc')}
        />
      ) : (
        <div
          role="img"
          aria-label={`Balance history chart for ${history?.accountName ?? 'All Accounts'} from ${history?.startDate ?? ''} to ${history?.endDate ?? ''}, showing ${chartData.length} ${chartData.length === 1 ? 'data point' : 'data points'}.`}
          className="h-64 w-full min-w-0"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="balanceHistoryFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="var(--color-chart-grid)"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--color-chart-grid)' }}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={72}
                tickFormatter={(val: number) =>
                  new Intl.NumberFormat(locale, {
                    notation: 'compact',
                    maximumFractionDigits: 1,
                  }).format(val)
                }
              />
              <Tooltip content={<BalanceTooltip currency={currency} />} />
              <Area
                type="monotone"
                dataKey="balanceNum"
                stroke="var(--color-chart-1)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#balanceHistoryFill)"
                activeDot={{ r: 5, strokeWidth: 2, fill: 'var(--color-chart-1)' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
