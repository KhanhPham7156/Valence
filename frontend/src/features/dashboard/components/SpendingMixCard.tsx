import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';
import { useTranslation } from '@/i18n';
import { formatMoney, toDecimal } from '@/lib/money';
import type { AnalyticsSummary, CategoryAnalytics } from '@/types/domain';
import { buildSpendingMixSegments } from '../utils/dashboardFormatters';

export interface SpendingMixCardProps {
  analytics?: CategoryAnalytics;
  summary?: AnalyticsSummary;
  currency: string;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
}

export function SpendingMixCard({
  analytics,
  summary,
  currency,
  isLoading,
  isError,
  onRetry,
}: SpendingMixCardProps) {
  const { t } = useTranslation();
  const segments = buildSpendingMixSegments(analytics?.categories ?? []);
  const totalSpent = analytics?.totalAmount ?? summary?.totalExpense ?? '0';
  const savingsRate = toDecimal(summary?.savingsRate ?? 0);

  const savingsBadgeVariant = savingsRate.isNegative()
    ? 'expense'
    : savingsRate.isZero()
      ? 'muted'
      : 'income';

  const savingsLabel = savingsRate.isNegative()
    ? t('dashboard.deficitBadge', { rate: savingsRate.abs().toFixed(1) })
    : t('dashboard.savingsBadge', { rate: savingsRate.toFixed(1) });

  return (
    <Card className="flex flex-col justify-between gap-4">
      <div>
        <CardHeader className="items-start">
          <div>
            <CardTitle>{t('dashboard.spendingMixTitle')}</CardTitle>
            <CardDescription>
              {t('dashboard.spendingMixDesc')}
              {analytics
                ? t('dashboard.spendingMixRange', {
                    start: analytics.startDate,
                    end: analytics.endDate,
                  })
                : ''}
            </CardDescription>
          </div>
          <Badge variant={savingsBadgeVariant}>{savingsLabel}</Badge>
        </CardHeader>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3.5 w-full rounded-full" />
            <SkeletonText lines={4} />
          </div>
        ) : isError ? (
          <EmptyState
            variant="error"
            title={t('dashboard.spendingMixErrorTitle')}
            description={t('dashboard.spendingMixErrorDesc')}
            action={
              onRetry ? (
                <Button variant="secondary" size="sm" onClick={onRetry}>
                  {t('common.retry')}
                </Button>
              ) : undefined
            }
          />
        ) : segments.length === 0 ? (
          <EmptyState
            title={t('dashboard.spendingMixEmptyTitle')}
            description={t('dashboard.spendingMixEmptyDesc')}
          />
        ) : (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {t('dashboard.totalSpent')}
              </span>
              <span className="mono-num text-xl font-bold text-foreground">
                {formatMoney(totalSpent, currency)}
              </span>
            </div>

            {/* 100% largest-remainder stacked bar */}
            <div
              role="img"
              aria-label={t('dashboard.spendingMixBarAria')}
              className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
            >
              {segments.map((segment) => (
                <div
                  key={segment.item.categoryId}
                  title={`${segment.item.categoryName}: ${segment.sharePercent}%`}
                  style={{
                    width: `${segment.sharePercent}%`,
                    backgroundColor: segment.color,
                  }}
                  className="h-full transition-[width] duration-300 ease-out first:rounded-l-full last:rounded-r-full"
                />
              ))}
            </div>

            {/* Clickable legend linking to filtered transactions */}
            <ul className="divide-y divide-border">
              {segments.map((segment) => (
                <li key={segment.item.categoryId}>
                  <Link
                    to={`/transactions?categoryId=${segment.item.categoryId}`}
                    className="group flex items-center justify-between gap-3 py-2.5 text-sm transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: segment.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-card-foreground group-hover:text-accent">
                        {segment.item.categoryName}
                      </span>
                      <span className="mono-num text-xs text-muted-foreground">
                        {segment.sharePercent}%
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="mono-num font-semibold text-foreground">
                        {formatMoney(segment.item.amount, currency)}
                      </span>
                      <ChevronRight
                        className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}
