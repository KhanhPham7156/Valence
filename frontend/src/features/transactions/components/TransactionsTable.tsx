import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Pencil,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { SkeletonTableRows } from '@/components/ui/Skeleton';
import { useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatSignedMoney, toDecimal } from '@/lib/money';
import type { Transaction } from '@/types/domain';
import type {
  TransactionSortDir,
  TransactionSortField,
} from '../utils/transactionFilters';

export interface TransactionsTableProps {
  transactions: readonly Transaction[];
  isLoading: boolean;
  isFetching?: boolean;
  isError: boolean;
  hasActiveFilters: boolean;
  page: number;
  size: number;
  totalPages: number;
  totalElements: number;
  sortBy: TransactionSortField;
  sortDir: TransactionSortDir;
  selectedIds: ReadonlySet<number>;
  highlightedId: number | null;
  isDeletingSelection?: boolean;
  onSortChange: (field: TransactionSortField) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  onToggleSelect: (id: number) => void;
  onToggleSelectAll: (checked: boolean) => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onEditTransaction: (transaction: Transaction) => void;
  onAddTransaction: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

function formatDisplayDate(isoDate: string, locale: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

function SortIcon({
  active,
  dir,
}: {
  active: boolean;
  dir: TransactionSortDir;
}) {
  if (!active) {
    return <ArrowUpDown className="size-3.5 text-muted-foreground" aria-hidden="true" />;
  }
  return dir === 'asc' ? (
    <ArrowUp className="size-3.5 text-accent" aria-hidden="true" />
  ) : (
    <ArrowDown className="size-3.5 text-accent" aria-hidden="true" />
  );
}

export function TransactionsTable({
  transactions,
  isLoading,
  isFetching = false,
  isError,
  hasActiveFilters,
  page,
  size,
  totalPages,
  totalElements,
  sortBy,
  sortDir,
  selectedIds,
  highlightedId,
  isDeletingSelection = false,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onToggleSelect,
  onToggleSelectAll,
  onClearSelection,
  onDeleteSelected,
  onEditTransaction,
  onAddTransaction,
  onClearFilters,
  onRetry,
}: TransactionsTableProps) {
  const { t, locale } = useTranslation();
  const [fabVisible, setFabVisible] = useState(true);
  const lastScrollY = useRef(0);

  // Scroll-aware mobile + Add FAB
  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY <= 40 || currentY < lastScrollY.current) {
        setFabVisible(true);
      } else if (currentY > lastScrollY.current + 8) {
        setFabVisible(false);
      }
      lastScrollY.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const allOnPageSelected =
    transactions.length > 0 &&
    transactions.every((tx) => selectedIds.has(tx.id));

  const handleRowClick = (
    event: React.MouseEvent<HTMLElement>,
    tx: Transaction,
  ) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, input, a, label')) {
      return;
    }
    const selection = window.getSelection()?.toString();
    if (selection && selection.length > 0) {
      return;
    }
    onEditTransaction(tx);
  };

  if (isLoading) {
    return <SkeletonTableRows rows={6} columns={5} />;
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 shadow-xs">
        <EmptyState
          icon={<Receipt />}
          title={t('transactions.errorTitle')}
          description={t('transactions.errorDesc')}
          action={
            <Button variant="primary" size="sm" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          }
        />
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 shadow-xs">
        <EmptyState
          icon={<Receipt />}
          title={
            hasActiveFilters
              ? t('transactions.emptyFilteredTitle')
              : t('transactions.emptyTitle')
          }
          description={
            hasActiveFilters
              ? t('transactions.emptyFilteredDesc')
              : t('transactions.emptyDesc')
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={onClearFilters}>
                {t('common.clearFilters')}
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="size-4" />}
                onClick={onAddTransaction}
              >
                {t('transactions.addTransaction')}
              </Button>
            )
          }
        />
      </div>
    );
  }

  return (
    <div
      aria-busy={isFetching || undefined}
      className={cn(
        'space-y-3 transition-opacity duration-150',
        isFetching && 'opacity-75',
      )}
    >
      {/* Mobile Sort Header (<640px) */}
      <div className="flex items-center justify-between gap-2 sm:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSortChange('transactionDate')}
            className={cn(
              'inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold cursor-pointer',
              sortBy === 'transactionDate'
                ? 'border-accent bg-card text-foreground'
                : 'border-border bg-card text-muted-foreground',
            )}
          >
            <span>{t('transactions.sortDate')}</span>
            <SortIcon active={sortBy === 'transactionDate'} dir={sortDir} />
          </button>

          <button
            type="button"
            onClick={() => onSortChange('amount')}
            className={cn(
              'inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold cursor-pointer',
              sortBy === 'amount'
                ? 'border-accent bg-card text-foreground'
                : 'border-border bg-card text-muted-foreground',
            )}
          >
            <span>{t('transactions.sortAmount')}</span>
            <SortIcon active={sortBy === 'amount'} dir={sortDir} />
          </button>
        </div>

        <label className="inline-flex min-h-11 items-center gap-2 px-2 text-xs font-medium text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={allOnPageSelected}
            onChange={(event) => onToggleSelectAll(event.target.checked)}
            className="size-4 rounded-sm border-input-border accent-accent"
          />
          <span>{t('common.all')}</span>
        </label>
      </div>

      {/* Desktop Semantic Table (>=640px) */}
      <div className="hidden sm:block overflow-x-auto rounded-lg border border-border bg-card shadow-xs">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            {t('transactions.tableCaption')}
          </caption>
          <thead>
            <tr className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="w-11 px-4 py-3">
                <input
                  type="checkbox"
                  aria-label={t('transactions.selectAllAria')}
                  checked={allOnPageSelected}
                  onChange={(event) => onToggleSelectAll(event.target.checked)}
                  className="size-4 rounded-sm border-input-border accent-accent cursor-pointer"
                />
              </th>
              <th
                scope="col"
                aria-sort={
                  sortBy === 'transactionDate'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="px-4 py-3"
              >
                <button
                  type="button"
                  onClick={() => onSortChange('transactionDate')}
                  className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wide hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span>{t('common.date')}</span>
                  <SortIcon active={sortBy === 'transactionDate'} dir={sortDir} />
                </button>
              </th>
              <th scope="col" className="px-4 py-3">
                {t('transactions.details')}
              </th>
              <th scope="col" className="px-4 py-3">
                {t('common.category')}
              </th>
              <th scope="col" className="px-4 py-3">
                {t('common.account')}
              </th>
              <th
                scope="col"
                aria-sort={
                  sortBy === 'amount'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="px-4 py-3 text-right"
              >
                <button
                  type="button"
                  onClick={() => onSortChange('amount')}
                  className="ml-auto inline-flex items-center gap-1.5 font-semibold uppercase tracking-wide hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span>{t('common.amount')}</span>
                  <SortIcon active={sortBy === 'amount'} dir={sortDir} />
                </button>
              </th>
              <th scope="col" className="w-14 px-4 py-3 text-right">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {transactions.map((tx) => {
              const isSelected = selectedIds.has(tx.id);
              const isHighlighted = highlightedId === tx.id;
              const isIncome = tx.categoryType === 'INCOME';
              const signedValue = isIncome
                ? toDecimal(tx.amount)
                : toDecimal(tx.amount).negated();
              const primaryLabel =
                tx.merchant || tx.description || tx.categoryName;
              const secondaryLabel =
                tx.merchant && tx.description ? tx.description : tx.location;

              return (
                <tr
                  key={tx.id}
                  onClick={(event) => handleRowClick(event, tx)}
                  className={cn(
                    'group cursor-pointer transition-colors duration-300',
                    isSelected
                      ? 'bg-accent/8'
                      : 'hover:bg-muted/40',
                    isHighlighted &&
                      'bg-income-subtle/60 motion-reduce:transition-none',
                  )}
                >
                  <td className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label={t('transactions.selectTxAria', { label: primaryLabel })}
                      checked={isSelected}
                      onChange={() => onToggleSelect(tx.id)}
                      className="size-4 rounded-sm border-input-border accent-accent cursor-pointer"
                    />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground mono-num">
                    {formatDisplayDate(tx.transactionDate, locale)}
                  </td>
                  <td className="max-w-xs px-4 py-3.5">
                    <div className="truncate font-medium text-foreground">
                      {primaryLabel}
                    </div>
                    {secondaryLabel && (
                      <div className="truncate text-xs text-muted-foreground">
                        {secondaryLabel}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <Badge
                      variant={isIncome ? 'income' : 'expense'}
                      icon={
                        isIncome ? (
                          <ArrowUpRight className="size-3.5" />
                        ) : (
                          <ArrowDownRight className="size-3.5" />
                        )
                      }
                    >
                      {tx.categoryName}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                    {tx.accountName}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-4 py-3.5 text-right font-semibold mono-num',
                      isIncome ? 'text-income' : 'text-expense',
                    )}
                  >
                    <span className="inline-flex items-center justify-end gap-1">
                      {isIncome ? (
                        <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="size-3.5 shrink-0" aria-hidden="true" />
                      )}
                      {formatSignedMoney(signedValue, tx.currencyCode)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('transactions.editTxAria', { label: primaryLabel })}
                      onClick={() => onEditTransaction(tx)}
                      className="opacity-80 group-hover:opacity-100"
                    >
                      <Pencil className="size-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked 3-Row Cards (<640px) */}
      <div className="space-y-2.5 sm:hidden">
        {transactions.map((tx) => {
          const isSelected = selectedIds.has(tx.id);
          const isHighlighted = highlightedId === tx.id;
          const isIncome = tx.categoryType === 'INCOME';
          const signedValue = isIncome
            ? toDecimal(tx.amount)
            : toDecimal(tx.amount).negated();
          const primaryLabel =
            tx.merchant || tx.description || tx.categoryName;

          return (
            <article
              key={tx.id}
              onClick={(event) => handleRowClick(event, tx)}
              className={cn(
                'rounded-lg border border-border bg-card p-3.5 shadow-xs transition-colors duration-300',
                isSelected && 'border-accent bg-accent/8',
                isHighlighted &&
                  'bg-income-subtle/60 motion-reduce:transition-none',
              )}
            >
              {/* Row 1: Checkbox + Primary Title + Signed Amount */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <label
                    className="inline-flex min-h-11 min-w-11 -m-2.5 shrink-0 items-center justify-center rounded-md cursor-pointer"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      aria-label={t('transactions.selectTxAria', { label: primaryLabel })}
                      checked={isSelected}
                      onChange={() => onToggleSelect(tx.id)}
                      className="size-5 rounded-sm border-input-border accent-accent cursor-pointer"
                    />
                  </label>
                  <span className="truncate font-semibold text-foreground">
                    {primaryLabel}
                  </span>
                </div>
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 text-sm font-semibold mono-num',
                    isIncome ? 'text-income' : 'text-expense',
                  )}
                >
                  {isIncome ? (
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowDownRight className="size-3.5" aria-hidden="true" />
                  )}
                  {formatSignedMoney(signedValue, tx.currencyCode)}
                </span>
              </div>

              {/* Row 2: Category Badge + Account */}
              <div className="mt-2 flex items-center justify-between gap-2 pl-7.5">
                <Badge
                  variant={isIncome ? 'income' : 'expense'}
                  icon={
                    isIncome ? (
                      <ArrowUpRight className="size-3.5" />
                    ) : (
                      <ArrowDownRight className="size-3.5" />
                    )
                  }
                >
                  {tx.categoryName}
                </Badge>
                <span className="truncate text-xs text-muted-foreground">
                  {tx.accountName}
                </span>
              </div>

              {/* Row 3: Date + Description/Location + Resting Edit Icon */}
              <div className="mt-2 flex items-center justify-between gap-2 pl-7.5 text-xs text-muted-foreground">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 mono-num">
                    {formatDisplayDate(tx.transactionDate, locale)}
                  </span>
                  {(tx.description || tx.location) && (
                    <span className="truncate">
                      · {tx.description || tx.location}
                    </span>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('transactions.editTxAria', { label: primaryLabel })}
                  onClick={() => onEditTransaction(tx)}
                  className="shrink-0 text-muted-foreground"
                >
                  <Pencil className="size-4" />
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Pagination */}
      <div className="rounded-lg border border-border bg-card px-4 pb-4 shadow-xs">
        <Pagination
          page={page}
          totalPages={totalPages}
          pageSize={size}
          totalElements={totalElements}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      </div>

      {/* Mobile Thumb-Zone Contextual Selection Bar (<640px) */}
      {selectedIds.size > 0 && (
        <div
          role="region"
          aria-label={t('transactions.bulkSelectionAria')}
          className="fixed inset-x-4 bottom-4 z-30 flex items-center justify-between gap-3 rounded-lg border border-border bg-primary px-4 py-2.5 text-on-primary shadow-lg sm:hidden"
        >
          <span className="text-sm font-semibold mono-num">
            {t('transactions.selectedCount', { count: selectedIds.size })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearSelection}
              className="text-on-primary hover:bg-on-primary/15 hover:text-on-primary"
            >
              {t('common.clear')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              loading={isDeletingSelection}
              leftIcon={<Trash2 className="size-4" />}
              onClick={onDeleteSelected}
            >
              {t('common.delete')}
            </Button>
          </div>
        </div>
      )}

      {/* Mobile Scroll-Aware + Add FAB (<640px, hidden when selection bar active) */}
      {selectedIds.size === 0 && (
        <Button
          variant="primary"
          size="md"
          aria-label={t('transactions.addTransaction')}
          aria-hidden={!fabVisible || undefined}
          tabIndex={fabVisible ? 0 : -1}
          onClick={onAddTransaction}
          leftIcon={<Plus className="size-5" />}
          className={cn(
            'fixed right-4 bottom-5 z-30 rounded-full shadow-lg transition-transform duration-200 sm:hidden',
            fabVisible ? 'translate-y-0' : 'translate-y-24 pointer-events-none',
          )}
        >
          {t('common.add')}
        </Button>
      )}
    </div>
  );
}
