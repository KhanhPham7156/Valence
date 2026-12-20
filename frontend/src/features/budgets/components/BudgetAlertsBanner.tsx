import { Link } from 'react-router-dom';
import { AlertCircle, AlertTriangle, ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useTranslation } from '@/i18n';
import { formatMoney, toDecimal } from '@/lib/money';
import type { BudgetAlert } from '@/types/domain';
import { formatDaysRemaining } from '../utils/budgetUtils';

export interface BudgetAlertsBannerProps {
  alerts: readonly BudgetAlert[];
}

export function BudgetAlertsBanner({ alerts }: BudgetAlertsBannerProps) {
  const { t } = useTranslation();

  if (alerts.length === 0) {
    return null;
  }

  const exceededCount = alerts.filter(
    (alert) => alert.alertLevel === 'EXCEEDED',
  ).length;
  const warningCount = alerts.length - exceededCount;

  return (
    <Card
      role="region"
      aria-label={t('budgets.activeAlerts')}
      className={
        exceededCount > 0
          ? 'border-expense/40 bg-expense-subtle/35'
          : 'border-warning/40 bg-warning-subtle/35'
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {exceededCount > 0 ? (
            <AlertCircle className="size-5 shrink-0 text-expense" aria-hidden="true" />
          ) : (
            <AlertTriangle className="size-5 shrink-0 text-warning" aria-hidden="true" />
          )}
          <h2 className="text-base font-semibold text-foreground">
            {t('budgets.activeAlertsBannerTitle', { count: alerts.length })}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {exceededCount > 0 && (
            <Badge variant="expense" icon={<AlertCircle className="size-3.5" />}>
              {t('budgets.exceededCount', { count: exceededCount })}
            </Badge>
          )}
          {warningCount > 0 && (
            <Badge variant="warning" icon={<AlertTriangle className="size-3.5" />}>
              {t('budgets.warningCount', { count: warningCount })}
            </Badge>
          )}
        </div>
      </div>

      <ul className="divide-y divide-border rounded-md border border-border bg-card">
        {alerts.map((alert) => {
          const isExceeded = alert.alertLevel === 'EXCEEDED';
          const transactionsHref =
            alert.categoryId !== null
              ? `/transactions?categoryId=${alert.categoryId}`
              : '/transactions';
          const pct = toDecimal(alert.spentPercentage)
            .toDecimalPlaces(1)
            .toString();

          return (
            <li
              key={alert.budgetId}
              className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={isExceeded ? 'expense' : 'warning'}
                    icon={
                      isExceeded ? (
                        <AlertCircle className="size-3.5" />
                      ) : (
                        <AlertTriangle className="size-3.5" />
                      )
                    }
                  >
                    {isExceeded ? t('budgets.exceeded') : t('budgets.warning')} ·{' '}
                    <span className="mono-num">{pct}%</span>
                  </Badge>
                  <span className="truncate font-semibold text-card-foreground">
                    {alert.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {alert.categoryName ?? t('budgets.allExpenseCategories')} ·{' '}
                    {formatDaysRemaining(alert.daysRemaining)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{alert.message}</p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 sm:justify-end">
                <div className="text-left sm:text-right">
                  <p className="mono-num text-sm font-semibold text-card-foreground">
                    {formatMoney(alert.spentAmount, alert.currencyCode)} /{' '}
                    {formatMoney(alert.limitAmount, alert.currencyCode)}
                  </p>
                  <p
                    className={`mono-num text-xs font-medium ${
                      isExceeded ? 'text-expense' : 'text-warning'
                    }`}
                  >
                    {isExceeded
                      ? t('transactions.budgetOver', {
                          amount: formatMoney(
                            toDecimal(alert.exceededAmount).abs(),
                            alert.currencyCode,
                          ),
                        })
                      : t('transactions.budgetLeft', {
                          amount: formatMoney(alert.remainingAmount, alert.currencyCode),
                        })}
                  </p>
                </div>

                <Link
                  to={transactionsHref}
                  aria-label={alert.name}
                  className="inline-flex min-h-11 sm:min-h-9 items-center gap-1 rounded-sm px-2.5 text-xs font-semibold text-accent hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span>{t('nav.transactions')}</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
