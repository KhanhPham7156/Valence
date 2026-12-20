import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  PiggyBank,
  Plus,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { categoriesApi } from '@/features/categories/api/categoriesApi';
import { useTranslation, type TranslationKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import { useAuthStore } from '@/stores/authStore';
import type { Budget } from '@/types/domain';
import { budgetsApi } from '../api/budgetsApi';
import { BudgetAlertsBanner } from '../components/BudgetAlertsBanner';
import { BudgetCard } from '../components/BudgetCard';
import { BudgetModal } from '../components/BudgetModal';
import {
  filterBudgetsByPeriod,
  summarizeBudgets,
  type BudgetPeriodFilter,
} from '../utils/budgetUtils';

const PERIOD_FILTER_OPTIONS: { value: BudgetPeriodFilter; labelKey: TranslationKey }[] = [
  { value: 'ALL', labelKey: 'common.all' },
  { value: 'DAILY', labelKey: 'common.daily' },
  { value: 'WEEKLY', labelKey: 'common.weekly' },
  { value: 'MONTHLY', labelKey: 'common.monthly' },
  { value: 'YEARLY', labelKey: 'common.yearly' },
];

export function BudgetsPage() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const defaultCurrency = user?.defaultCurrency ?? user?.currency ?? 'VND';

  const [periodFilter, setPeriodFilter] = useState<BudgetPeriodFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: budgetsApi.getBudgets,
  });

  const alertsQuery = useQuery({
    queryKey: ['budgets', 'alerts'],
    queryFn: budgetsApi.getBudgetAlerts,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'EXPENSE', true],
    queryFn: () => categoriesApi.getCategories({ type: 'EXPENSE', tree: true }),
  });

  const budgets = useMemo(() => budgetsQuery.data ?? [], [budgetsQuery.data]);
  const alerts = useMemo(() => alertsQuery.data ?? [], [alertsQuery.data]);
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const summary = useMemo(() => summarizeBudgets(budgets), [budgets]);
  const filteredBudgets = useMemo(
    () => filterBudgetsByPeriod(budgets, periodFilter),
    [budgets, periodFilter],
  );

  const exceededAlertCount = alerts.filter(
    (alert) => alert.alertLevel === 'EXCEEDED',
  ).length;
  const warningAlertCount = alerts.length - exceededAlertCount;

  const openCreateModal = () => {
    setEditingBudget(null);
    setModalOpen(true);
  };

  const openEditModal = (budget: Budget) => {
    setEditingBudget(budget);
    setModalOpen(true);
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t('budgets.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('budgets.subtitle')}
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          leftIcon={<Plus className="size-4" />}
          onClick={openCreateModal}
          className="w-full sm:w-auto"
        >
          {t('budgets.createBudget')}
        </Button>
      </div>

      {/* Period Filter */}
      <div
        role="group"
        aria-label={t('budgets.filterPeriodAria')}
        className="inline-flex w-fit flex-wrap items-center gap-1 rounded-md border border-border bg-card p-1"
      >
        {PERIOD_FILTER_OPTIONS.map((option) => {
          const isActive = periodFilter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => setPeriodFilter(option.value)}
              className={cn(
                'min-h-11 sm:min-h-9 rounded-sm px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                isActive
                  ? 'bg-accent text-on-accent shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t(option.labelKey)}
            </button>
          );
        })}
      </div>

      {/* Summary KPIs (Grouped by Currency + Active Alerts) */}
      {budgetsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : !budgetsQuery.isError ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summary.byCurrency.map((group) => {
            const isOver = group.totalRemaining.isNegative();
            return (
              <Card key={group.currencyCode} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Wallet className="size-4" aria-hidden="true" />
                    <span>
                      {t('budgets.currencyBudgets', { currency: group.currencyCode })}
                    </span>
                  </div>
                  <Badge variant="muted">
                    {t('accounts.activeCount', { count: group.budgetCount })}
                  </Badge>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    {t('budgets.spentTotalLimit')}
                  </p>
                  <p className="mono-num mt-0.5 text-lg font-bold text-card-foreground">
                    {formatMoney(group.totalSpent, group.currencyCode)}{' '}
                    <span className="text-sm font-normal text-muted-foreground">
                      / {formatMoney(group.totalLimit, group.currencyCode)}
                    </span>
                  </p>
                </div>

                <p
                  className={cn(
                    'mono-num text-sm font-semibold',
                    isOver ? 'text-expense' : 'text-income',
                  )}
                >
                  {isOver
                    ? t('budgets.overTotalLimit', {
                        amount: formatMoney(group.totalRemaining.abs(), group.currencyCode),
                      })
                    : t('budgets.leftOverall', {
                        amount: formatMoney(group.totalRemaining, group.currencyCode),
                      })}
                </p>
              </Card>
            );
          })}

          <Card className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t('budgets.activeAlerts')}
              </span>
              {alerts.length === 0 ? (
                <Badge
                  variant="income"
                  icon={<CheckCircle2 className="size-3.5" />}
                >
                  {t('budgets.allOnTrack')}
                </Badge>
              ) : exceededAlertCount > 0 ? (
                <Badge
                  variant="expense"
                  icon={<AlertCircle className="size-3.5" />}
                >
                  {t('budgets.attentionNeeded')}
                </Badge>
              ) : (
                <Badge
                  variant="warning"
                  icon={<AlertTriangle className="size-3.5" />}
                >
                  {t('budgets.nearLimit')}
                </Badge>
              )}
            </div>

            <p className="mono-num text-2xl font-bold text-card-foreground">
              {alerts.length}
            </p>

            <p className="text-xs text-muted-foreground">
              {alerts.length === 0
                ? t('budgets.noThresholdAlerts')
                : t('budgets.alertsBreakdown', {
                    exceeded: exceededAlertCount,
                    warning: warningAlertCount,
                  })}
            </p>
          </Card>
        </div>
      ) : null}

      {/* Active Alerts Banner */}
      {!alertsQuery.isLoading && !alertsQuery.isError && alerts.length > 0 && (
        <BudgetAlertsBanner alerts={alerts} />
      )}

      {/* Budgets Grid / Loading / Error / Empty */}
      {budgetsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : budgetsQuery.isError ? (
        <EmptyState
          variant="error"
          title={t('budgets.errorTitle')}
          description={extractApiErrorMessage(
            budgetsQuery.error,
            t('budgets.errorDesc'),
          )}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void budgetsQuery.refetch();
                void alertsQuery.refetch();
              }}
            >
              {t('common.retry')}
            </Button>
          }
        />
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="size-6" />}
          title={t('budgets.emptyTitle')}
          description={t('budgets.emptyDesc')}
          action={
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="size-4" />}
              onClick={openCreateModal}
            >
              {t('budgets.createBudget')}
            </Button>
          }
        />
      ) : filteredBudgets.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="size-6" />}
          title={t('budgets.emptyPeriodTitle', {
            period: t(
              PERIOD_FILTER_OPTIONS.find((opt) => opt.value === periodFilter)
                ?.labelKey ?? 'common.all',
            ).toLowerCase(),
          })}
          description={t('budgets.emptyPeriodDesc')}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPeriodFilter('ALL')}
            >
              {t('budgets.showAllPeriods')}
            </Button>
          }
          secondaryAction={
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="size-4" />}
              onClick={openCreateModal}
            >
              {t('budgets.createBudget')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBudgets.map((budget) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              onEdit={openEditModal}
            />
          ))}
        </div>
      )}

      <BudgetModal
        open={modalOpen}
        budget={editingBudget}
        categories={categories}
        defaultCurrency={defaultCurrency}
        onClose={() => {
          setModalOpen(false);
          setEditingBudget(null);
        }}
      />
    </div>
  );
}
