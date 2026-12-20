import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button, EmptyState, Skeleton } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  countActiveFilters,
  DEFAULT_TRANSACTION_FILTERS,
  formatTransactionDateHeader,
  groupTransactionsByDate,
  mergeTransactionRouteParams,
  parseTransactionRouteParams,
  TransactionFiltersSheet,
  TransactionRow,
  useInfiniteTransactions,
  useTransactionAccounts,
  useTransactionCategories,
  type TransactionFilterState,
} from '@/features/transactions';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { useAuthStore } from '@/stores/authStore';
import type { Transaction } from '@/types/domain';

type LedgerListItem =
  | { kind: 'header'; key: string; label: string; count: number }
  | { kind: 'transaction'; key: string; transaction: Transaction };

const SEARCH_DEBOUNCE_MS = 300;

export default function TransactionsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const params = useLocalSearchParams<{
    accountId?: string;
    categoryId?: string;
    type?: string;
  }>();

  const parsedRouteParams = useMemo(
    () =>
      parseTransactionRouteParams({
        accountId: params.accountId,
        categoryId: params.categoryId,
        type: params.type,
      }),
    [params.accountId, params.categoryId, params.type],
  );

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [lastRouteParamKey, setLastRouteParamKey] = useState<string>(
    parsedRouteParams.key,
  );
  const [filters, setFilters] = useState<TransactionFilterState>(() =>
    mergeTransactionRouteParams(DEFAULT_TRANSACTION_FILTERS, parsedRouteParams),
  );
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Sync route search params when navigated from Accounts or Budgets without effect cascading.
  if (parsedRouteParams.key !== lastRouteParamKey) {
    setLastRouteParamKey(parsedRouteParams.key);
    if (parsedRouteParams.hasAnyParam) {
      setFilters((prev) => mergeTransactionRouteParams(prev, parsedRouteParams));
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const transactionsQuery = useInfiniteTransactions(filters, debouncedSearch);
  const accountsQuery = useTransactionAccounts();
  const categoriesQuery = useTransactionCategories();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const transactions = useMemo(
    () => transactionsQuery.data?.pages.flatMap((page) => page.content) ?? [],
    [transactionsQuery.data],
  );

  const totalElements = transactionsQuery.data?.pages[0]?.totalElements ?? 0;
  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);
  const shouldGroupByDate = filters.sortBy === 'transactionDate';

  const listItems = useMemo<LedgerListItem[]>(() => {
    if (!shouldGroupByDate) {
      return transactions.map((tx) => ({
        kind: 'transaction',
        key: `tx-${tx.id}`,
        transaction: tx,
      }));
    }

    const grouped = groupTransactionsByDate(transactions);
    const items: LedgerListItem[] = [];
    for (const group of grouped) {
      items.push({
        kind: 'header',
        key: `hdr-${group.date}`,
        label: formatTransactionDateHeader(group.date),
        count: group.items.length,
      });
      for (const tx of group.items) {
        items.push({
          kind: 'transaction',
          key: `tx-${tx.id}`,
          transaction: tx,
        });
      }
    }
    return items;
  }, [shouldGroupByDate, transactions]);

  const fallbackCurrency = user?.defaultCurrency || 'VND';

  const handleOpenDetail = useCallback(
    (tx: Transaction) => {
      router.push({
        pathname: '/transactions/[id]',
        params: { id: String(tx.id) },
      });
    },
    [router],
  );

  const handleOpenNew = useCallback(() => {
    router.push('/transactions/new');
  }, [router]);

  const handleEndReached = useCallback(() => {
    if (
      transactionsQuery.hasNextPage &&
      !transactionsQuery.isFetchingNextPage
    ) {
      void transactionsQuery.fetchNextPage();
    }
  }, [transactionsQuery]);

  const handleRefresh = useCallback(() => {
    void transactionsQuery.refetch();
  }, [transactionsQuery]);

  const handleClearAll = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setFilters(DEFAULT_TRANSACTION_FILTERS);
  }, []);

  const hasSearchOrFilters = activeFilterCount > 0 || debouncedSearch.length > 0;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {/* Search & Filter Bar */}
      <View
        style={[
          styles.toolbar,
          { backgroundColor: theme.background, borderBottomColor: theme.border },
        ]}
      >
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.card, borderColor: theme.inputBorder },
          ]}
        >
          <Ionicons
            name="search-outline"
            size={18}
            color={theme.mutedForeground}
          />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder={t('transactions.searchPlaceholder')}
            placeholderTextColor={theme.mutedForeground}
            accessibilityLabel={t('transactions.searchA11y')}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.searchInput, { color: theme.text }]}
          />
          {searchInput.length > 0 ? (
            <Pressable
              onPress={() => setSearchInput('')}
              accessibilityRole="button"
              accessibilityLabel={t('transactions.clearSearchA11y')}
              hitSlop={8}
              style={styles.clearSearchButton}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={theme.mutedForeground}
              />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => setFiltersOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={
            activeFilterCount > 0
              ? t('transactions.filtersActiveA11y', {
                  count: activeFilterCount,
                })
              : t('transactions.filtersOpenA11y')
          }
          style={({ pressed }) => [
            styles.filterButton,
            {
              backgroundColor:
                activeFilterCount > 0 ? theme.accent : theme.card,
              borderColor:
                activeFilterCount > 0 ? theme.accent : theme.inputBorder,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={activeFilterCount > 0 ? theme.onAccent : theme.text}
          />
          {activeFilterCount > 0 ? (
            <View
              style={[
                styles.filterBadge,
                { backgroundColor: theme.onAccent },
              ]}
            >
              <Text style={[styles.filterBadgeText, { color: theme.accent }]}>
                {activeFilterCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Summary & Active Filter Reset Row */}
      {!transactionsQuery.isLoading && !transactionsQuery.isError ? (
        <View style={styles.metaBar}>
          <Text style={[styles.countText, { color: theme.textSecondary }]}>
            {totalElements === 1
              ? t('transactions.countSingular', { count: totalElements })
              : t('transactions.countPlural', { count: totalElements })}
          </Text>
          {hasSearchOrFilters ? (
            <Pressable
              onPress={handleClearAll}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={[styles.clearAllText, { color: theme.accent }]}>
                {t('common.clearAll')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Ledger Body */}
      {transactionsQuery.isLoading ? (
        <View style={styles.skeletonContainer}>
          <Skeleton width={110} height={16} />
          <Skeleton width="100%" height={66} />
          <Skeleton width="100%" height={66} />
          <Skeleton width={130} height={16} />
          <Skeleton width="100%" height={66} />
          <Skeleton width="100%" height={66} />
        </View>
      ) : transactionsQuery.isError ? (
        <View style={styles.errorState}>
          <EmptyState
            icon="cloud-offline-outline"
            title={t('transactions.loadError')}
            description={t('common.connectionError')}
          />
          <Button
            title={t('common.retry')}
            variant="secondary"
            onPress={handleRefresh}
            style={styles.retryButton}
          />
        </View>
      ) : (
        <FlatList
          data={listItems}
          keyExtractor={(item) => item.key}
          contentContainerStyle={[
            styles.listContent,
            listItems.length === 0 && styles.emptyListContent,
          ]}
          showsVerticalScrollIndicator={false}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={
                transactionsQuery.isRefetching &&
                !transactionsQuery.isFetchingNextPage
              }
              onRefresh={handleRefresh}
              tintColor={theme.accent}
              colors={[theme.accent]}
            />
          }
          renderItem={({ item }) => {
            if (item.kind === 'header') {
              return (
                <View style={styles.sectionHeader}>
                  <Text
                    style={[
                      styles.sectionHeaderText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      styles.sectionCountText,
                      { color: theme.mutedForeground },
                    ]}
                  >
                    {item.count}
                  </Text>
                </View>
              );
            }

            return (
              <TransactionRow
                transaction={item.transaction}
                fallbackCurrency={fallbackCurrency}
                showDate={!shouldGroupByDate}
                onPress={handleOpenDetail}
              />
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title={
                hasSearchOrFilters
                  ? t('transactions.emptyFilteredTitle')
                  : t('transactions.emptyTitle')
              }
              description={
                hasSearchOrFilters
                  ? t('transactions.emptyFilteredDesc')
                  : t('transactions.emptyDesc')
              }
              actionLabel={
                hasSearchOrFilters
                  ? t('transactions.emptyFilteredAction')
                  : t('transactions.emptyAction')
              }
              onAction={hasSearchOrFilters ? handleClearAll : handleOpenNew}
            />
          }
          ListFooterComponent={
            transactionsQuery.isFetchingNextPage ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={theme.accent} />
              </View>
            ) : undefined
          }
        />
      )}

      {/* Floating + Add Button */}
      <Pressable
        onPress={handleOpenNew}
        accessibilityRole="button"
        accessibilityLabel={t('dashboard.addTransactionA11y')}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: theme.accent,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        <Ionicons name="add" size={22} color={theme.onAccent} />
        <Text style={[styles.fabLabel, { color: theme.onAccent }]}>
          {t('common.add')}
        </Text>
      </Pressable>

      <TransactionFiltersSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onApply={setFilters}
        accounts={accounts}
        categories={categories}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
    borderBottomWidth: 1,
  },
  searchBox: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm + 4,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: 42,
    fontSize: Typography.scale.base.fontSize,
  },
  clearSearchButton: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: Radii.full,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeText: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: 2,
  },
  countText: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.medium,
  },
  clearAllText: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  skeletonContainer: {
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  retryButton: {
    minWidth: 120,
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: 96,
    gap: Spacing.sm,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs + 2,
    paddingHorizontal: 2,
  },
  sectionHeaderText: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionCountText: {
    fontSize: Typography.scale.xs.fontSize,
  },
  footerLoader: {
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  fab: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.md,
    minHeight: 50,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabLabel: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.semibold,
  },
});
