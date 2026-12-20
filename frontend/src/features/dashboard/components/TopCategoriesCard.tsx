import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonText } from '@/components/ui/Skeleton';
import { useTranslation } from '@/i18n';
import { formatMoney, toDecimal } from '@/lib/money';
import type { TopCategories } from '@/types/domain';
import { getChartColor } from '../utils/dashboardFormatters';

export interface TopCategoriesCardProps {
  topCategories?: TopCategories;
  currency: string;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
}

export function TopCategoriesCard({
  topCategories,
  currency,
  isLoading,
  isError,
  onRetry,
}: TopCategoriesCardProps) {
  const { t } = useTranslation();
  const categories = topCategories?.categories ?? [];

  return (
    <Card className="flex flex-col justify-between gap-4">
      <div>
        <CardHeader>
          <div>
            <CardTitle>{t('dashboard.topCategoriesTitle')}</CardTitle>
            <CardDescription>
              {topCategories
                ? t('dashboard.topCategoriesDesc', {
                    count: categories.length,
                    total: topCategories.totalCategories,
                  })
                : t('dashboard.topCategoriesFallbackDesc')}
            </CardDescription>
          </div>
          <Link
            to="/categories"
            className="text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-sm"
          >
            {t('dashboard.allCategories')}
          </Link>
        </CardHeader>

        {isLoading ? (
          <SkeletonText lines={5} />
        ) : isError ? (
          <EmptyState
            variant="error"
            title={t('dashboard.topCategoriesErrorTitle')}
            description={t('dashboard.topCategoriesErrorDesc')}
            action={
              onRetry ? (
                <Button variant="secondary" size="sm" onClick={onRetry}>
                  {t('common.retry')}
                </Button>
              ) : undefined
            }
          />
        ) : categories.length === 0 ? (
          <EmptyState
            title={t('dashboard.topCategoriesEmptyTitle')}
            description={t('dashboard.topCategoriesEmptyDesc')}
          />
        ) : (
          <ol className="space-y-3">
            {categories.map((category, index) => {
              const pct = Math.min(
                100,
                Math.max(0, toDecimal(category.percentage).toNumber()),
              );
              const barColor = getChartColor(index, category.color);

              return (
                <li key={category.categoryId}>
                  <Link
                    to={`/transactions?categoryId=${category.categoryId}`}
                    className="group block rounded-md border border-transparent p-2 transition-colors hover:border-border hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="mono-num inline-flex size-6 shrink-0 items-center justify-center rounded-sm bg-muted text-xs font-semibold text-muted-foreground">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-card-foreground group-hover:text-accent">
                            {category.categoryName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {t(
                              category.transactionCount === 1
                                ? 'dashboard.txCountSingular'
                                : 'dashboard.txCountPlural',
                              { count: category.transactionCount },
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 text-right">
                        <div>
                          <p className="mono-num font-semibold text-foreground">
                            {formatMoney(category.amount, currency)}
                          </p>
                          <p className="mono-num text-xs text-muted-foreground">
                            {pct.toFixed(1)}%
                          </p>
                        </div>
                        <ChevronRight
                          className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <div
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full transition-[width] duration-300 ease-out"
                        style={{
                          width: `${Math.max(4, pct)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Card>
  );
}
