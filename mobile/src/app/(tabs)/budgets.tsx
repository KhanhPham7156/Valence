import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AmountText,
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  BUDGET_PERIOD_LABELS,
  BUDGET_PERIOD_ORDER,
  BudgetCard,
  BudgetFormModal,
  filterBudgetsByPeriod,
  summarizeBudgets,
  toCreateBudgetRequest,
  toUpdateBudgetRequest,
  useBudgetAlertsQuery,
  useBudgetsQuery,
  useCreateBudgetMutation,
  useDeleteBudgetMutation,
  useExpenseCategoriesQuery,
  useUpdateBudgetMutation,
  type BudgetFormValues,
  type BudgetPeriodFilter,
} from '@/features/budgets';
import { useTheme } from '@/hooks/use-theme';
import { normalizeApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import type { Budget } from '@/types/domain';

const PERIOD_FILTER_OPTIONS: readonly {
  value: BudgetPeriodFilter;
  label: string;
}[] = [
  { value: 'ALL', label: 'All' },
  ...BUDGET_PERIOD_ORDER.map((period) => ({
    value: period,
    label: BUDGET_PERIOD_LABELS[period],
  })),
];

const DUPLICATE_BUDGET_MESSAGE =
  'An active budget already exists for this category, period, and date range.';

export default function BudgetsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);

  const budgetsQuery = useBudgetsQuery();
  const alertsQuery = useBudgetAlertsQuery();
  const categoriesQuery = useExpenseCategoriesQuery();

  const createMutation = useCreateBudgetMutation();
  const updateMutation = useUpdateBudgetMutation();
  const deleteMutation = useDeleteBudgetMutation();

  const [periodFilter, setPeriodFilter] = useState<BudgetPeriodFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const budgets = useMemo(
    () => budgetsQuery.data ?? [],
    [budgetsQuery.data],
  );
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

  const exceededAlerts = useMemo(
    () => alerts.filter((alert) => alert.alertLevel === 'EXCEEDED'),
    [alerts],
  );
  const warningAlertCount = alerts.length - exceededAlerts.length;
  const hasExceededAlert = exceededAlerts.length > 0;
  const primaryAlert = exceededAlerts[0] ?? alerts[0];

  const defaultCurrency =
    user?.defaultCurrency || budgets[0]?.currencyCode || 'VND';

  const handleOpenCreate = () => {
    setEditingBudget(null);
    setApiError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (budget: Budget) => {
    setEditingBudget(budget);
    setApiError(null);
    setModalOpen(true);
  };

  const handleOpenTransactions = (budget: Budget) => {
    router.push({
      pathname: '/(tabs)/transactions',
      params:
        budget.categoryId !== null
          ? { categoryId: String(budget.categoryId), type: 'EXPENSE' }
          : { type: 'EXPENSE' },
    });
  };

  const handleRefresh = () => {
    void Promise.all([budgetsQuery.refetch(), alertsQuery.refetch()]);
  };

  const handleSubmitForm = async (values: BudgetFormValues) => {
    setApiError(null);
    try {
      if (editingBudget) {
        await updateMutation.mutateAsync({
          id: editingBudget.id,
          payload: toUpdateBudgetRequest(values),
        });
        toast.success('Budget updated');
      } else {
        await createMutation.mutateAsync(toCreateBudgetRequest(values));
        toast.success('Budget created');
      }
      setModalOpen(false);
      setEditingBudget(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.status === 409) {
        setApiError(DUPLICATE_BUDGET_MESSAGE);
        return;
      }
      setApiError(normalized.message || 'Could not save budget.');
    }
  };

  const performDelete = async (budget: Budget) => {
    try {
      await deleteMutation.mutateAsync(budget.id);
      toast.success('Budget deleted', `${budget.name} has been removed.`);
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        'Delete failed',
        normalized.message || 'Could not delete budget.',
      );
    }
  };

  const handleConfirmDelete = (budget: Budget) => {
    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (message: string) => boolean }
      ).confirm;
      if (!confirmFn || confirmFn(`Delete budget "${budget.name}"?`)) {
        void performDelete(budget);
      }
      return;
    }

    Alert.alert(
      'Delete Budget',
      `Are you sure you want to delete "${budget.name}"? Existing transactions will not be affected.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void performDelete(budget);
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={budgetsQuery.isRefetching || alertsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      >
        {/* Active Alerts Summary Banner */}
        {!alertsQuery.isLoading && !alertsQuery.isError && alerts.length > 0 ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.alertBanner,
              {
                backgroundColor: hasExceededAlert
                  ? theme.expenseSubtle
                  : theme.warningSubtle,
                borderColor: hasExceededAlert ? theme.expense : theme.warning,
              },
            ]}
          >
            <View style={styles.alertIconWrap}>
              <Ionicons
                name={hasExceededAlert ? 'alert-circle' : 'warning'}
                size={22}
                color={hasExceededAlert ? theme.expense : theme.warning}
              />
            </View>
            <View style={styles.alertCopy}>
              <View style={styles.alertHeaderRow}>
                <Text
                  style={[
                    styles.alertTitle,
                    { color: hasExceededAlert ? theme.expense : theme.warning },
                  ]}
                >
                  {alerts.length}{' '}
                  {alerts.length === 1 ? 'Budget Alert' : 'Budget Alerts'}
                </Text>
                <Text
                  style={[
                    styles.alertCounts,
                    { color: theme.textSecondary },
                  ]}
                >
                  {exceededAlerts.length} exceeded · {warningAlertCount} warning
                </Text>
              </View>
              {primaryAlert ? (
                <Text
                  style={[styles.alertMessage, { color: theme.text }]}
                  numberOfLines={2}
                >
                  {primaryAlert.message ||
                    `${primaryAlert.name} is at ${primaryAlert.spentPercentage}% of limit`}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Summary Header Card */}
        <Card style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.heroCopy}>
              <Text style={[styles.heroLabel, { color: theme.textSecondary }]}>
                Active Budgets
              </Text>
              {budgetsQuery.isLoading ? (
                <Skeleton width={160} height={28} />
              ) : (
                <View style={styles.heroCountRow}>
                  <Text style={[styles.heroCount, { color: theme.text }]}>
                    {summary.budgetCount}
                  </Text>
                  {summary.exceededCount > 0 ? (
                    <Badge
                      label={`${summary.exceededCount} exceeded`}
                      variant="expense"
                      size="sm"
                    />
                  ) : null}
                  {summary.warningCount > 0 ? (
                    <Badge
                      label={`${summary.warningCount} near limit`}
                      variant="warning"
                      size="sm"
                    />
                  ) : null}
                  {summary.budgetCount > 0 &&
                  summary.exceededCount === 0 &&
                  summary.warningCount === 0 ? (
                    <Badge label="All on track" variant="income" size="sm" />
                  ) : null}
                </View>
              )}
            </View>

            <Button
              title="Add"
              size="sm"
              variant="primary"
              onPress={handleOpenCreate}
              leftIcon={
                <Ionicons name="add" size={18} color={theme.onPrimary} />
              }
              accessibilityLabel="Create Budget"
            />
          </View>

          {!budgetsQuery.isLoading &&
          !budgetsQuery.isError &&
          summary.byCurrency.length > 0 ? (
            <View style={styles.currencySummaryList}>
              {summary.byCurrency.map((group) => {
                const isOver = group.totalRemaining.isNegative();
                return (
                  <View
                    key={group.currencyCode}
                    style={[
                      styles.currencySummaryRow,
                      { borderTopColor: theme.border },
                    ]}
                  >
                    <View style={styles.currencySummaryLeft}>
                      <Text
                        style={[
                          styles.currencyCode,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {group.currencyCode} ({group.budgetCount})
                      </Text>
                      <View style={styles.currencySpentLimit}>
                        <AmountText
                          amount={group.totalSpent}
                          currency={group.currencyCode}
                          signed={false}
                          size="sm"
                          weight="bold"
                          tone="neutral"
                        />
                        <Text
                          style={[
                            styles.slashText,
                            { color: theme.mutedForeground },
                          ]}
                        >
                          /
                        </Text>
                        <AmountText
                          amount={group.totalLimit}
                          currency={group.currencyCode}
                          signed={false}
                          size="xs"
                          weight="medium"
                          tone="neutral"
                          style={{ color: theme.textSecondary }}
                        />
                      </View>
                    </View>

                    <View style={styles.currencyRemaining}>
                      <AmountText
                        amount={group.totalRemaining.abs()}
                        currency={group.currencyCode}
                        signed={false}
                        size="sm"
                        weight="semibold"
                        tone={isOver ? 'expense' : 'income'}
                      />
                      <Text
                        style={[
                          styles.currencyRemainingLabel,
                          { color: isOver ? theme.expense : theme.income },
                        ]}
                      >
                        {isOver ? 'over' : 'left'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </Card>

        {/* Period Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {PERIOD_FILTER_OPTIONS.map((option) => {
            const isSelected = periodFilter === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setPeriodFilter(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isSelected ? theme.accent : theme.card,
                    borderColor: isSelected ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color: isSelected ? theme.onAccent : theme.textSecondary,
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Body */}
        {budgetsQuery.isLoading ? (
          <View style={styles.skeletonList}>
            <Skeleton width="100%" height={176} />
            <Skeleton width="100%" height={176} />
            <Skeleton width="100%" height={176} />
          </View>
        ) : budgetsQuery.isError ? (
          <View style={styles.errorState}>
            <EmptyState
              icon="cloud-offline-outline"
              title="Could not load budgets"
              description="Check your connection and try again."
            />
            <Button
              title="Retry"
              variant="secondary"
              onPress={handleRefresh}
            />
          </View>
        ) : budgets.length === 0 ? (
          <EmptyState
            icon="pie-chart-outline"
            title="No budgets yet"
            description="Set daily, weekly, monthly, or yearly spending limits to track categories and get threshold alerts."
            actionLabel="Create First Budget"
            onAction={handleOpenCreate}
          />
        ) : filteredBudgets.length === 0 && periodFilter !== 'ALL' ? (
          <EmptyState
            icon="filter-outline"
            title={`No ${BUDGET_PERIOD_LABELS[periodFilter].toLowerCase()} budgets`}
            description="Switch to All periods or create a budget for this timeframe."
            actionLabel="Show All Periods"
            onAction={() => setPeriodFilter('ALL')}
          />
        ) : (
          <View style={styles.budgetList}>
            {filteredBudgets.map((budget) => (
              <BudgetCard
                key={budget.id}
                budget={budget}
                onEdit={handleOpenEdit}
                onDelete={handleConfirmDelete}
                onPressTransactions={handleOpenTransactions}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <BudgetFormModal
        visible={modalOpen}
        budget={editingBudget}
        categories={categories}
        defaultCurrency={defaultCurrency}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        apiError={apiError}
        onClose={() => {
          setModalOpen(false);
          setEditingBudget(null);
          setApiError(null);
        }}
        onSubmit={(values) => {
          void handleSubmitForm(values);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  alertIconWrap: {
    paddingTop: 2,
  },
  alertCopy: {
    flex: 1,
    gap: 4,
  },
  alertHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  alertTitle: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.bold,
  },
  alertCounts: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.medium,
  },
  alertMessage: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  heroCard: {
    gap: Spacing.sm,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  heroCopy: {
    flex: 1,
    gap: 4,
  },
  heroLabel: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  heroCount: {
    fontSize: Typography.scale.xxl.fontSize,
    lineHeight: Typography.scale.xxl.lineHeight,
    fontWeight: Typography.weights.bold,
  },
  currencySummaryList: {
    gap: 0,
  },
  currencySummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    marginTop: Spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.sm,
  },
  currencySummaryLeft: {
    gap: 2,
    flex: 1,
  },
  currencyCode: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  currencySpentLimit: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 4,
  },
  slashText: {
    fontSize: Typography.scale.xs.fontSize,
  },
  currencyRemaining: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  currencyRemainingLabel: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.xs + 2,
    paddingVertical: 2,
  },
  filterPill: {
    minHeight: 38,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillText: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  skeletonList: {
    gap: Spacing.sm + 4,
  },
  errorState: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  budgetList: {
    gap: Spacing.sm + 4,
  },
});
