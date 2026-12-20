import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { accountsApi } from '@/features/accounts/api/accountsApi';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { budgetsApi } from '@/features/budgets/api/budgetsApi';
import { categoriesApi } from '@/features/categories/api/categoriesApi';
import { useTranslation } from '@/i18n';
import { useToastStore } from '@/stores/toastStore';
import type { Transaction } from '@/types/domain';
import { transactionsApi } from '../api/transactionsApi';
import { TransactionModal } from '../components/TransactionModal';
import { TransactionsTable } from '../components/TransactionsTable';
import { TransactionsToolbar } from '../components/TransactionsToolbar';
import { downloadTransactionsCsv } from '../utils/csvExport';
import {
  parseTransactionSearchParams,
  serializeTransactionSearchParams,
  toTransactionQueryParams,
  type ActiveFilterChip,
  type TransactionFilterState,
  type TransactionSortField,
} from '../utils/transactionFilters';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

export function TransactionsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const showUndoToast = useToastStore((state) => state.showUndoToast);

  const filters = useMemo(
    () => parseTransactionSearchParams(searchParams),
    [searchParams],
  );
  const queryParams = useMemo(
    () => toTransactionQueryParams(filters),
    [filters],
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [isDeletingSelection, setIsDeletingSelection] = useState(false);

  const updateFilters = useCallback(
    (patch: Partial<TransactionFilterState>) => {
      const nextState: TransactionFilterState = {
        ...filters,
        ...patch,
        openNew: false,
      };
      setSearchParams(serializeTransactionSearchParams(nextState), {
        replace: true,
      });
    },
    [filters, setSearchParams],
  );

  // Deep link support: /transactions?new=1 from Dashboard CTA
  useEffect(() => {
    if (filters.openNew) {
      setEditingTransaction(null);
      setModalOpen(true);
      const cleaned = new URLSearchParams(searchParams);
      cleaned.delete('new');
      setSearchParams(cleaned, { replace: true });
    }
  }, [filters.openNew, searchParams, setSearchParams]);

  // Cleanup highlight timer on unmount
  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  // Keyboard shortcuts: '/' focuses search, 'N' opens Add Transaction modal
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        modalOpen ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isTypingTarget(event.target)
      ) {
        return;
      }

      if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        setEditingTransaction(null);
        setModalOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen]);

  const transactionsQuery = useQuery({
    queryKey: ['transactions', 'list', queryParams],
    queryFn: () => transactionsApi.getTransactions(queryParams),
    placeholderData: keepPreviousData,
  });

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.getAccounts,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'tree'],
    queryFn: () => categoriesApi.getCategories({ tree: true }),
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: budgetsApi.getBudgets,
  });

  const transactions = useMemo(
    () => transactionsQuery.data?.content ?? [],
    [transactionsQuery.data],
  );
  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const budgets = budgetsQuery.data ?? [];

  // Clear selection when page or filters change
  useEffect(() => {
    setSelectedIds(new Set());
  }, [searchParams]);

  const triggerRowHighlight = useCallback((id: number) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedId(id);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId(null);
      highlightTimerRef.current = null;
    }, 1200);
  }, []);

  const invalidateAllRelated = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      queryClient.invalidateQueries({ queryKey: ['accounts'] }),
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
    ]);
  }, [queryClient]);

  const restoreDeletedTransactions = useCallback(
    async (deletedItems: readonly Transaction[]) => {
      try {
        for (const item of deletedItems) {
          await transactionsApi.createTransaction({
            accountId: item.accountId,
            categoryId: item.categoryId,
            receiptId: item.receiptId ?? undefined,
            amount: item.amount,
            currencyCode: item.currencyCode,
            merchant: item.merchant ?? undefined,
            location: item.location ?? undefined,
            description: item.description ?? undefined,
            transactionDate: item.transactionDate.slice(0, 10),
          });
        }
        await invalidateAllRelated();
        showToast({
          message:
            deletedItems.length === 1
              ? t('transactions.restoredSingular')
              : t('transactions.restoredPlural', { count: deletedItems.length }),
          variant: 'success',
        });
      } catch (error) {
        showToast({
          message: extractApiErrorMessage(
            error,
            t('transactions.restoreError'),
          ),
          variant: 'error',
        });
      }
    },
    [invalidateAllRelated, showToast, t],
  );

  const handleDeleteSingle = useCallback(
    async (tx: Transaction) => {
      await transactionsApi.deleteTransaction(tx.id);
      await invalidateAllRelated();
      showUndoToast({
        message: t('transactions.deletedSingle'),
        onUndo: () => restoreDeletedTransactions([tx]),
      });
    },
    [invalidateAllRelated, restoreDeletedTransactions, showUndoToast, t],
  );

  const handleDeleteSelected = useCallback(async () => {
    if (selectedIds.size === 0) return;
    const toDelete = transactions.filter((tx) => selectedIds.has(tx.id));
    if (toDelete.length === 0) return;

    setIsDeletingSelection(true);
    try {
      await Promise.all(
        toDelete.map((tx) => transactionsApi.deleteTransaction(tx.id)),
      );
      setSelectedIds(new Set());
      setBulkConfirmOpen(false);
      await invalidateAllRelated();
      showUndoToast({
        message: t(
          toDelete.length === 1
            ? 'transactions.deletedMultipleSingular'
            : 'transactions.deletedMultiplePlural',
          { count: toDelete.length },
        ),
        onUndo: () => restoreDeletedTransactions(toDelete),
      });
    } catch (error) {
      showToast({
        message: extractApiErrorMessage(
          error,
          t('transactions.deleteSelectedError'),
        ),
        variant: 'error',
      });
    } finally {
      setIsDeletingSelection(false);
    }
  }, [
    invalidateAllRelated,
    restoreDeletedTransactions,
    selectedIds,
    showToast,
    showUndoToast,
    t,
    transactions,
  ]);

  const handleSortChange = useCallback(
    (field: TransactionSortField) => {
      const nextDir =
        filters.sortBy === field && filters.sortDir === 'desc' ? 'asc' : 'desc';
      updateFilters({ sortBy: field, sortDir: nextDir, page: 0 });
    },
    [filters.sortBy, filters.sortDir, updateFilters],
  );

  const handleClearFilterKey = useCallback(
    (key: ActiveFilterChip['key']) => {
      if (key === 'categoryId' || key === 'accountId') {
        updateFilters({ [key]: null, page: 0 });
      } else {
        updateFilters({ [key]: '', page: 0 });
      }
    },
    [updateFilters],
  );

  const handleClearAllFilters = useCallback(() => {
    setSearchParams(
      serializeTransactionSearchParams({
        search: '',
        type: '',
        categoryId: null,
        accountId: null,
        startDate: '',
        endDate: '',
        minAmount: '',
        maxAmount: '',
        page: 0,
        size: filters.size,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
        openNew: false,
      }),
      { replace: true },
    );
  }, [filters.size, filters.sortBy, filters.sortDir, setSearchParams]);

  const hasActiveFilters = Boolean(
    filters.search.trim() ||
      filters.type ||
      filters.categoryId !== null ||
      filters.accountId !== null ||
      filters.startDate ||
      filters.endDate ||
      filters.minAmount.trim() ||
      filters.maxAmount.trim(),
  );

  return (
    <div className="min-w-0 space-y-4 pb-16 sm:pb-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {t('transactions.title')}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('transactions.subtitle')}
        </p>
      </div>

      <TransactionsToolbar
        filters={filters}
        accounts={accounts}
        categories={categories}
        selectedCount={selectedIds.size}
        isDeletingSelection={isDeletingSelection}
        hasTransactionsToExport={transactions.length > 0}
        searchInputRef={searchInputRef}
        onFilterChange={updateFilters}
        onClearFilterKey={handleClearFilterKey}
        onClearAllFilters={handleClearAllFilters}
        onClearSelection={() => setSelectedIds(new Set())}
        onDeleteSelected={() => setBulkConfirmOpen(true)}
        onExportCsv={() => {
          downloadTransactionsCsv(transactions);
          showToast({
            message: t('transactions.exportedCsv', { count: transactions.length }),
            variant: 'info',
          });
        }}
        onAddTransaction={() => {
          setEditingTransaction(null);
          setModalOpen(true);
        }}
      />

      <TransactionsTable
        transactions={transactions}
        isLoading={transactionsQuery.isLoading}
        isFetching={transactionsQuery.isFetching}
        isError={transactionsQuery.isError}
        hasActiveFilters={hasActiveFilters}
        page={transactionsQuery.data?.number ?? filters.page}
        size={transactionsQuery.data?.size ?? filters.size}
        totalPages={transactionsQuery.data?.totalPages ?? 0}
        totalElements={transactionsQuery.data?.totalElements ?? 0}
        sortBy={filters.sortBy}
        sortDir={filters.sortDir}
        selectedIds={selectedIds}
        highlightedId={highlightedId}
        isDeletingSelection={isDeletingSelection}
        onSortChange={handleSortChange}
        onPageChange={(nextPage) => updateFilters({ page: nextPage })}
        onPageSizeChange={(nextSize) =>
          updateFilters({ size: nextSize, page: 0 })
        }
        onToggleSelect={(id) => {
          setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
              next.delete(id);
            } else {
              next.add(id);
            }
            return next;
          });
        }}
        onToggleSelectAll={(checked) => {
          if (checked) {
            setSelectedIds(new Set(transactions.map((tx) => tx.id)));
          } else {
            setSelectedIds(new Set());
          }
        }}
        onClearSelection={() => setSelectedIds(new Set())}
        onDeleteSelected={() => setBulkConfirmOpen(true)}
        onEditTransaction={(tx) => {
          setEditingTransaction(tx);
          setModalOpen(true);
        }}
        onAddTransaction={() => {
          setEditingTransaction(null);
          setModalOpen(true);
        }}
        onClearFilters={handleClearAllFilters}
        onRetry={() => {
          void transactionsQuery.refetch();
        }}
      />

      <TransactionModal
        open={modalOpen}
        transaction={editingTransaction}
        accounts={accounts}
        categories={categories}
        budgets={budgets}
        defaultAccountId={filters.accountId}
        defaultCategoryId={filters.categoryId}
        defaultType={filters.type}
        onClose={() => {
          setModalOpen(false);
          setEditingTransaction(null);
        }}
        onSaved={triggerRowHighlight}
        onRequestDelete={handleDeleteSingle}
      />

      <Modal
        open={bulkConfirmOpen}
        onClose={() => {
          if (!isDeletingSelection) {
            setBulkConfirmOpen(false);
          }
        }}
        title={t(
          selectedIds.size === 1
            ? 'transactions.bulkDeleteTitleSingular'
            : 'transactions.bulkDeleteTitlePlural',
          { count: selectedIds.size },
        )}
        description={t('transactions.bulkDeleteDesc')}
        size="sm"
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <Button
              variant="secondary"
              size="md"
              disabled={isDeletingSelection}
              onClick={() => setBulkConfirmOpen(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              size="md"
              loading={isDeletingSelection}
              onClick={handleDeleteSelected}
            >
              {t(
                selectedIds.size === 1
                  ? 'transactions.bulkDeleteBtnSingular'
                  : 'transactions.bulkDeleteBtnPlural',
                { count: selectedIds.size },
              )}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          {t('transactions.bulkDeleteUndoNote')}
        </p>
      </Modal>
    </div>
  );
}
