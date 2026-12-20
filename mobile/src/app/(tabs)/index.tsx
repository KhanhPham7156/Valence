import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  BalanceHistoryCard,
  BudgetAlertsBanner,
  CategoryBreakdownCard,
  PeriodComparisonCard,
  RecentTransactionsCard,
  SummaryHeroCard,
  useDashboardData,
  type DashboardPeriod,
} from '@/features/dashboard';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';

const PERIOD_OPTIONS: readonly {
  value: DashboardPeriod;
  labelKey: TranslationKey;
}[] = [
  { value: 'WEEKLY', labelKey: 'dashboard.period.weekly' },
  { value: 'MONTHLY', labelKey: 'dashboard.period.monthly' },
  { value: 'YEARLY', labelKey: 'dashboard.period.yearly' },
];

export default function OverviewScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const [period, setPeriod] = useState<DashboardPeriod>('MONTHLY');

  const {
    user,
    currency,
    rangeLabel,
    activeAccountCount,
    netWorth,
    summaryQuery,
    comparisonQuery,
    categoryBreakdownQuery,
    topCategoriesQuery,
    balanceHistoryQuery,
    budgetAlertsQuery,
    recentTransactionsQuery,
    accountsQuery,
    isRefreshing,
    refresh,
  } = useDashboardData(period);

  const greetingName =
    user?.fullName?.trim() || user?.username || t('dashboard.defaultName');
  const alerts = budgetAlertsQuery.data ?? [];
  const recentTransactions = recentTransactionsQuery.data?.content ?? [];

  const handleOpenTransactions = () => {
    router.push('/(tabs)/transactions');
  };

  const handleOpenNewTransaction = () => {
    router.push('/transactions/new');
  };

  const handleOpenTransactionDetail = (id: number) => {
    router.push({
      pathname: '/transactions/[id]',
      params: { id: String(id) },
    });
  };

  const handleOpenBudgets = () => {
    router.push('/(tabs)/budgets');
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            void refresh();
          }}
          tintColor={theme.accent}
          colors={[theme.accent]}
        />
      }
    >
      {/* Greeting & Quick Add Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text
            style={[styles.greeting, { color: theme.text }]}
            numberOfLines={1}
          >
            {t('dashboard.hello', { name: greetingName })}
          </Text>
          <Text style={[styles.rangeLabel, { color: theme.textSecondary }]}>
            {rangeLabel}
          </Text>
        </View>

        <Button
          title={t('common.add')}
          size="sm"
          variant="primary"
          leftIcon={<Ionicons name="add" size={18} color={theme.onPrimary} />}
          onPress={handleOpenNewTransaction}
          accessibilityLabel={t('dashboard.addTransactionA11y')}
        />
      </View>

      {/* Segmented Period Selector */}
      <View
        accessibilityRole="tablist"
        accessibilityLabel={t('dashboard.periodA11y')}
        style={[
          styles.periodBar,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        {PERIOD_OPTIONS.map((option) => {
          const isSelected = option.value === period;
          return (
            <Pressable
              key={option.value}
              onPress={() => setPeriod(option.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.periodButton,
                isSelected && { backgroundColor: theme.accent },
              ]}
            >
              <Text
                style={[
                  styles.periodLabel,
                  {
                    color: isSelected ? theme.onAccent : theme.textSecondary,
                  },
                ]}
              >
                {t(option.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Active Budget Alerts Banner */}
      <BudgetAlertsBanner alerts={alerts} onPress={handleOpenBudgets} />

      {/* Summary Hero Card */}
      <SummaryHeroCard
        netWorth={netWorth}
        activeAccountCount={activeAccountCount}
        summary={summaryQuery.data}
        currency={currency}
        isLoading={accountsQuery.isLoading || summaryQuery.isLoading}
        isError={accountsQuery.isError && summaryQuery.isError}
        onRetry={() => {
          void accountsQuery.refetch();
          void summaryQuery.refetch();
        }}
      />

      {/* Period Comparison Card */}
      <PeriodComparisonCard
        comparison={comparisonQuery.data}
        isLoading={comparisonQuery.isLoading}
        isError={comparisonQuery.isError}
        onRetry={() => {
          void comparisonQuery.refetch();
        }}
      />

      {/* Balance History Trend Chart */}
      <BalanceHistoryCard
        history={balanceHistoryQuery.data}
        currency={currency}
        isLoading={balanceHistoryQuery.isLoading}
        isError={balanceHistoryQuery.isError}
        onRetry={() => {
          void balanceHistoryQuery.refetch();
        }}
      />

      {/* Category Spending Breakdown */}
      <CategoryBreakdownCard
        analytics={categoryBreakdownQuery.data}
        topCategories={topCategoriesQuery.data}
        currency={currency}
        isLoading={
          categoryBreakdownQuery.isLoading || topCategoriesQuery.isLoading
        }
        isError={categoryBreakdownQuery.isError && topCategoriesQuery.isError}
        onRetry={() => {
          void categoryBreakdownQuery.refetch();
          void topCategoriesQuery.refetch();
        }}
      />

      {/* Recent Transactions Preview */}
      <RecentTransactionsCard
        transactions={recentTransactions}
        currency={currency}
        isLoading={recentTransactionsQuery.isLoading}
        isError={recentTransactionsQuery.isError}
        onRetry={() => {
          void recentTransactionsQuery.refetch();
        }}
        onSeeAll={handleOpenTransactions}
        onSelectTransaction={(tx) => handleOpenTransactionDetail(tx.id)}
      />
    </ScrollView>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  greeting: {
    fontSize: Typography.scale.lg.fontSize,
    lineHeight: Typography.scale.lg.lineHeight,
    fontWeight: Typography.weights.bold,
  },
  rangeLabel: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  periodBar: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  periodButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodLabel: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
});
