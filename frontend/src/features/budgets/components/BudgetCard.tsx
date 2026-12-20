import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Pencil,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SkeletonText } from '@/components/ui/Skeleton';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation, type TranslationKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney, toDecimal } from '@/lib/money';
import type { Budget, BudgetPeriod } from '@/types/domain';
import { budgetsApi } from '../api/budgetsApi';
import {
  formatDaysRemaining,
  getBudgetThresholdState,
} from '../utils/budgetUtils';

export interface BudgetCardProps {
  budget: Budget;
  onEdit: (budget: Budget) => void;
}

const PERIOD_LABEL_KEYS: Record<BudgetPeriod, TranslationKey> = {
  DAILY: 'common.daily',
  WEEKLY: 'common.weekly',
  MONTHLY: 'common.monthly',
  YEARLY: 'common.yearly',
};

export function BudgetCard({ budget, onEdit }: BudgetCardProps) {
  const { t } = useTranslation();
  const [showProgress, setShowProgress] = useState(false);
  const progressPanelId = useId();

  const progressQuery = useQuery({
    queryKey: ['budgets', budget.id, 'progress'],
    queryFn: () => budgetsApi.getBudgetProgress(budget.id),
    enabled: showProgress,
  });

  const threshold = getBudgetThresholdState(
    budget.spentAmount,
    budget.limitAmount,
  );
  const isExceeded = threshold.status === 'EXCEEDED';
  const isWarning = threshold.status === 'WARNING';

  const progressBarColorClass = isExceeded
    ? 'bg-expense'
    : isWarning
      ? 'bg-warning'
      : 'bg-income';

  const transactionsHref =
    budget.categoryId !== null
      ? `/transactions?categoryId=${budget.categoryId}`
      : '/transactions';

  return (
    <Card className="flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        {/* Top Row: Name, Category, Period Badge & Edit Action */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="muted">{t(PERIOD_LABEL_KEYS[budget.period])}</Badge>
              <span className="truncate text-xs font-medium text-muted-foreground">
                {budget.categoryName ?? t('budgets.allExpenseCategories')}
              </span>
            </div>
            <h3 className="mt-1.5 truncate text-base font-semibold text-card-foreground">
              {budget.name}
            </h3>
          </div>

          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Pencil className="size-3.5" />}
            onClick={() => onEdit(budget)}
            aria-label={t('accounts.editAria', { name: budget.name })}
            className="shrink-0"
          >
            {t('common.edit')}
          </Button>
        </div>

        {/* Spent / Limit & Explicit Remainder (F7) */}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="mono-num text-sm font-semibold text-card-foreground">
            {formatMoney(budget.spentAmount, budget.currencyCode)}
            <span className="font-normal text-muted-foreground">
              {' '}
              / {formatMoney(budget.limitAmount, budget.currencyCode)}
            </span>
          </p>

          <p
            className={cn(
              'mono-num text-sm font-semibold',
              isExceeded
                ? 'text-expense'
                : isWarning
                  ? 'text-warning'
                  : 'text-income',
            )}
          >
            {threshold.isOver
              ? t('transactions.budgetOver', {
                  amount: formatMoney(threshold.remaining.abs(), budget.currencyCode),
                })
              : t('transactions.budgetLeft', {
                  amount: formatMoney(threshold.remaining, budget.currencyCode),
                })}
          </p>
        </div>

        {/* Accessible Progress Bar */}
        <div className="space-y-1.5">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(threshold.percentage))}
            aria-valuetext={`${threshold.percentage}%`}
            aria-label={budget.name}
            className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn(
                'h-full rounded-full transition-[width] duration-300 ease-out',
                progressBarColorClass,
              )}
              style={{ width: `${threshold.cappedPercentage}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {isExceeded ? (
              <Badge
                variant="expense"
                icon={<AlertCircle className="size-3.5" />}
              >
                {t('budgets.exceeded')} (<span className="mono-num">{threshold.percentage}%</span>)
              </Badge>
            ) : isWarning ? (
              <Badge
                variant="warning"
                icon={<AlertTriangle className="size-3.5" />}
              >
                {t('budgets.warning')} (<span className="mono-num">{threshold.percentage}%</span>)
              </Badge>
            ) : (
              <Badge
                variant="income"
                icon={<CheckCircle2 className="size-3.5" />}
              >
                {t('budgets.onTrack')} (<span className="mono-num">{threshold.percentage}%</span>)
              </Badge>
            )}

            <span className="mono-num text-xs text-muted-foreground">
              {formatDaysRemaining(budget.daysRemaining)}
            </span>
          </div>
        </div>

        {/* Expandable Live Progress Panel */}
        {showProgress && (
          <div
            id={progressPanelId}
            className="rounded-md border border-border bg-muted/35 p-3 text-xs"
          >
            {progressQuery.isLoading ? (
              <SkeletonText lines={3} />
            ) : progressQuery.isError ? (
              <div role="alert" className="space-y-2 text-expense">
                <p>
                  {extractApiErrorMessage(
                    progressQuery.error,
                    t('budgets.progressError'),
                  )}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void progressQuery.refetch()}
                >
                  {t('common.retry')}
                </Button>
              </div>
            ) : progressQuery.data ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-muted-foreground">
                    {t('budgets.currentPeriod')}
                  </span>
                  <span className="mono-num font-semibold text-card-foreground">
                    {progressQuery.data.currentPeriodStart} –{' '}
                    {progressQuery.data.currentPeriodEnd}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-muted-foreground">
                    {t('budgets.liveSpent')}
                  </span>
                  <span className="mono-num font-semibold text-card-foreground">
                    {formatMoney(
                      progressQuery.data.spentAmount,
                      progressQuery.data.currencyCode,
                    )}{' '}
                    (
                    {toDecimal(progressQuery.data.spentPercentage)
                      .toDecimalPlaces(1)
                      .toString()}
                    %)
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-muted-foreground">
                    {t('budgets.statusAndBalance')}
                  </span>
                  <span
                    className={cn(
                      'mono-num font-semibold',
                      progressQuery.data.isOverBudget
                        ? 'text-expense'
                        : 'text-income',
                    )}
                  >
                    {progressQuery.data.isOverBudget
                      ? t('budgets.overBudgetBy', {
                          amount: formatMoney(
                            toDecimal(progressQuery.data.spentAmount)
                              .minus(toDecimal(progressQuery.data.limitAmount))
                              .abs(),
                            progressQuery.data.currencyCode,
                          ),
                        })
                      : t('budgets.remainingAmount', {
                          amount: formatMoney(
                            progressQuery.data.remainingAmount,
                            progressQuery.data.currencyCode,
                          ),
                        })}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-muted-foreground">
                    {t('budgets.timeRemaining')}
                  </span>
                  <span className="mono-num font-medium text-card-foreground">
                    {formatDaysRemaining(progressQuery.data.daysRemaining)}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Footer: View/Hide Progress Toggle + Drill-down Link */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <Button
          variant="secondary"
          size="sm"
          aria-expanded={showProgress}
          aria-controls={progressPanelId}
          leftIcon={<BarChart3 className="size-3.5" />}
          rightIcon={
            showProgress ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )
          }
          onClick={() => setShowProgress((prev) => !prev)}
        >
          {showProgress ? t('budgets.hideProgress') : t('budgets.viewProgress')}
        </Button>

        <Link
          to={transactionsHref}
          aria-label={budget.name}
          className="inline-flex min-h-11 sm:min-h-8 items-center gap-1 rounded-sm px-2 text-xs font-semibold text-accent hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span>{t('nav.transactions')}</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
