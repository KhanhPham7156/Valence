import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  SkeletonTableRows,
} from '@/components/ui';
import { accountsApi } from '@/features/accounts/api/accountsApi';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { categoriesApi } from '@/features/categories/api/categoriesApi';
import { useTranslation } from '@/i18n';
import { formatMoney } from '@/lib/money';
import { useToastStore } from '@/stores/toastStore';
import type { RecurringFrequency, RecurringTransaction } from '@/types/domain';
import { recurringApi } from '../api/recurringApi';
import { RecurringModal } from '../components/RecurringModal';
import {
  filterRecurringTransactions,
  summarizeRecurringTransactions,
  type RecurringStatusFilter,
} from '../utils/recurringUtils';

function formatIsoDate(value: string | null, locale: string, fallback: string) {
  if (!value) return fallback;
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function RecurringPage() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] =
    useState<RecurringStatusFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringTransaction | null>(
    null,
  );
  const [deletingItem, setDeletingItem] = useState<RecurringTransaction | null>(
    null,
  );

  const recurringQuery = useQuery({
    queryKey: ['recurring-transactions'],
    queryFn: () => recurringApi.getRecurringTransactions(),
  });

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.getAccounts,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'tree'],
    queryFn: () => categoriesApi.getCategories({ tree: true }),
  });

  const frequencyLabelMap: Record<RecurringFrequency, string> = useMemo(
    () => ({
      DAILY: t('recurring.freqDaily'),
      WEEKLY: t('recurring.freqWeekly'),
      MONTHLY: t('recurring.freqMonthly'),
      YEARLY: t('recurring.freqYearly'),
    }),
    [t],
  );

  const items = useMemo(
    () => recurringQuery.data ?? [],
    [recurringQuery.data],
  );
  const summary = useMemo(() => summarizeRecurringTransactions(items), [items]);
  const filteredItems = useMemo(
    () => filterRecurringTransactions(items, search, statusFilter),
    [items, search, statusFilter],
  );

  const toggleMutation = useMutation({
    mutationFn: async (item: RecurringTransaction) => {
      return recurringApi.updateRecurringTransaction(item.id, {
        accountId: item.accountId,
        categoryId: item.categoryId,
        amount: item.amount,
        currencyCode: item.currencyCode,
        merchant: item.merchant ?? undefined,
        location: item.location ?? undefined,
        description: item.description ?? undefined,
        frequency: item.frequency,
        startDate: item.startDate,
        endDate: item.endDate ?? undefined,
        nextExecutionDate: item.nextExecutionDate,
        isActive: !item.isActive,
      });
    },
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({
        queryKey: ['recurring-transactions'],
      });
      showToast({
        message: updated.isActive
          ? t('recurring.resumedToast')
          : t('recurring.pausedToast'),
        variant: 'success',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(error, t('recurring.saveError')),
        variant: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => recurringApi.deleteRecurringTransaction(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['recurring-transactions'],
      });
      setDeletingItem(null);
      showToast({
        message: t('recurring.deletedToast'),
        variant: 'success',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(error, t('recurring.deleteError')),
        variant: 'error',
      });
    },
  });

  const openCreate = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEdit = (item: RecurringTransaction) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t('recurring.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('recurring.subtitle')}
          </p>
        </div>
        <Button
          variant="primary"
          leftIcon={<Plus className="size-4" />}
          onClick={openCreate}
        >
          {t('recurring.newSchedule')}
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('recurring.activeCountLabel')}
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground mono-num">
            {summary.active}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('recurring.pausedCountLabel')}
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground mono-num">
            {summary.paused}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('recurring.nextDueLabel')}
          </p>
          <p className="mt-1 text-lg font-semibold text-foreground mono-num">
            {formatIsoDate(summary.nextDueDate, locale, t('common.none'))}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <Input
            label={t('recurring.searchLabel')}
            placeholder={t('recurring.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftSlot={<Search className="size-4" aria-hidden="true" />}
          />
          <Select
            label={t('common.status')}
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as RecurringStatusFilter)
            }
            options={[
              {
                value: 'ALL',
                label: t('recurring.filterAll', { count: summary.total }),
              },
              {
                value: 'ACTIVE',
                label: t('recurring.filterActive', { count: summary.active }),
              },
              {
                value: 'PAUSED',
                label: t('recurring.filterPaused', { count: summary.paused }),
              },
            ]}
          />
        </div>
      </Card>

      {recurringQuery.isLoading ? (
        <SkeletonTableRows rows={5} columns={6} />
      ) : recurringQuery.isError ? (
        <EmptyState
          variant="error"
          title={t('recurring.loadErrorTitle')}
          description={extractApiErrorMessage(
            recurringQuery.error,
            t('recurring.loadErrorDesc'),
          )}
          action={
            <Button onClick={() => void recurringQuery.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Repeat className="size-6" />}
          title={
            items.length === 0
              ? t('recurring.emptyTitle')
              : t('recurring.noMatchTitle')
          }
          description={
            items.length === 0
              ? t('recurring.emptyDesc')
              : t('recurring.noMatchDesc')
          }
          action={
            items.length === 0 ? (
              <Button
                variant="primary"
                leftIcon={<Plus className="size-4" />}
                onClick={openCreate}
              >
                {t('recurring.newSchedule')}
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('ALL');
                }}
              >
                {t('common.clearFilters')}
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-md border border-border bg-card sm:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{t('recurring.title')}</caption>
              <thead className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    {t('recurring.scheduleCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('recurring.accountCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('recurring.frequencyLabel')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('recurring.nextRunCol')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    {t('recurring.amountLabel')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('common.status')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredItems.map((item) => {
                  const isIncome = item.categoryType === 'INCOME';
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">
                          {item.merchant || item.description || item.categoryName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {item.categoryName}
                          {item.description && item.merchant
                            ? ` · ${item.description}`
                            : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">
                        {item.accountName}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="muted">
                          {frequencyLabelMap[item.frequency]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground mono-num">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          {formatIsoDate(
                            item.nextExecutionDate,
                            locale,
                            t('common.none'),
                          )}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold mono-num ${
                          isIncome ? 'text-income' : 'text-expense'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatMoney(item.amount, item.currencyCode, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={item.isActive ? 'income' : 'warning'}>
                          {item.isActive
                            ? t('common.active')
                            : t('recurring.paused')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={toggleMutation.isPending}
                            onClick={() => toggleMutation.mutate(item)}
                            title={
                              item.isActive
                                ? t('recurring.pauseAction')
                                : t('recurring.resumeAction')
                            }
                            leftIcon={
                              item.isActive ? (
                                <Pause className="size-3.5" />
                              ) : (
                                <Play className="size-3.5" />
                              )
                            }
                          >
                            {item.isActive
                              ? t('recurring.pauseAction')
                              : t('recurring.resumeAction')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t('common.edit')}
                            onClick={() => openEdit(item)}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t('common.delete')}
                            onClick={() => setDeletingItem(item)}
                          >
                            <Trash2 className="size-4 text-expense" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="space-y-3 sm:hidden">
            {filteredItems.map((item) => {
              const isIncome = item.categoryType === 'INCOME';
              return (
                <Card key={item.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {item.merchant || item.description || item.categoryName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.categoryName} · {item.accountName}
                      </p>
                    </div>
                    <p
                      className={`shrink-0 font-semibold mono-num ${
                        isIncome ? 'text-income' : 'text-expense'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatMoney(item.amount, item.currencyCode, locale)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="muted">
                      {frequencyLabelMap[item.frequency]}
                    </Badge>
                    <Badge variant={item.isActive ? 'income' : 'warning'}>
                      {item.isActive
                        ? t('common.active')
                        : t('recurring.paused')}
                    </Badge>
                    <span className="mono-num">
                      {t('recurring.nextRunCol')}:{' '}
                      {formatIsoDate(
                        item.nextExecutionDate,
                        locale,
                        t('common.none'),
                      )}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      disabled={toggleMutation.isPending}
                      onClick={() => toggleMutation.mutate(item)}
                    >
                      {item.isActive
                        ? t('recurring.pauseAction')
                        : t('recurring.resumeAction')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openEdit(item)}
                    >
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setDeletingItem(item)}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <RecurringModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingItem={editingItem}
        accounts={accountsQuery.data ?? []}
        categories={categoriesQuery.data ?? []}
      />

      <Modal
        open={deletingItem !== null}
        onClose={() => !deleteMutation.isPending && setDeletingItem(null)}
        size="sm"
        title={t('recurring.deleteConfirmTitle')}
        description={
          deletingItem
            ? deletingItem.merchant ||
              deletingItem.description ||
              deletingItem.categoryName
            : undefined
        }
        footer={
          deletingItem && (
            <>
              <Button
                variant="secondary"
                disabled={deleteMutation.isPending}
                onClick={() => setDeletingItem(null)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="destructive"
                loading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deletingItem.id)}
              >
                {t('common.delete')}
              </Button>
            </>
          )
        }
      >
        <p className="text-sm text-muted-foreground">
          {t('recurring.deleteConfirmDesc')}
        </p>
      </Modal>
    </section>
  );
}
