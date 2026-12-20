import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Transaction } from '@/types/domain';

import { formatShortChartDate } from '../utils/dashboardFormatters';

export interface RecentTransactionsCardProps {
  transactions: readonly Transaction[];
  currency: string;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onSeeAll: () => void;
  onSelectTransaction?: (transaction: Transaction) => void;
}

export function RecentTransactionsCard({
  transactions,
  currency,
  isLoading,
  isError,
  onRetry,
  onSeeAll,
  onSelectTransaction,
}: RecentTransactionsCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <Card style={styles.card}>
        <Skeleton width={160} height={18} />
        <View style={styles.skeletonRows}>
          <Skeleton width="100%" height={44} />
          <Skeleton width="100%" height={44} />
          <Skeleton width="100%" height={44} />
        </View>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card style={styles.card}>
        <Text style={[styles.title, { color: theme.text }]}>
          {t('dashboard.recentTransactions')}
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {t('dashboard.recentTransactionsError')}
        </Text>
        <Button
          title={t('common.retry')}
          variant="secondary"
          size="sm"
          onPress={onRetry}
          style={styles.retryButton}
        />
      </Card>
    );
  }

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: theme.text }]}>
            {t('dashboard.recentTransactions')}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {t('dashboard.latestActivity')}
          </Text>
        </View>

        <Pressable
          onPress={onSeeAll}
          accessibilityRole="button"
          accessibilityLabel={t('common.seeAll')}
          hitSlop={8}
          style={({ pressed }) => [
            styles.seeAllButton,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.seeAllText, { color: theme.accent }]}>
            {t('common.seeAll')}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={theme.accent} />
        </Pressable>
      </View>

      {transactions.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title={t('transactions.emptyTitle')}
          description={t('dashboard.recentTransactionsEmpty')}
          style={styles.emptyState}
        />
      ) : (
        <View style={styles.list}>
          {transactions.map((tx, index) => {
            const isIncome = tx.categoryType === 'INCOME';
            const badgeBg = isIncome ? theme.incomeSubtle : theme.expenseSubtle;
            const iconColor = isIncome ? theme.income : theme.expense;
            const primaryLabel = tx.merchant?.trim() || tx.categoryName;
            const secondaryLabel = `${tx.accountName} · ${formatShortChartDate(tx.transactionDate.slice(0, 10))}`;

            return (
              <Pressable
                key={tx.id}
                disabled={!onSelectTransaction}
                onPress={() => onSelectTransaction?.(tx)}
                accessibilityRole={onSelectTransaction ? 'button' : undefined}
                accessibilityLabel={primaryLabel}
                style={({ pressed }) => [
                  styles.row,
                  index < transactions.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  },
                  pressed && onSelectTransaction && { opacity: 0.75 },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: badgeBg }]}>
                  <Ionicons
                    name={isIncome ? 'arrow-down' : 'arrow-up'}
                    size={16}
                    color={iconColor}
                  />
                </View>

                <View style={styles.rowBody}>
                  <Text
                    style={[styles.primaryLabel, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    {primaryLabel}
                  </Text>
                  <Text
                    style={[
                      styles.secondaryLabel,
                      { color: theme.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {secondaryLabel}
                  </Text>
                </View>

                <AmountText
                  amount={tx.amount}
                  currency={tx.currencyCode || currency}
                  transactionType={tx.categoryType}
                  size="sm"
                  weight="semibold"
                />
              </Pressable>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  subtitle: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 4,
    gap: 2,
  },
  seeAllText: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  list: {
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: Spacing.sm,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  primaryLabel: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  secondaryLabel: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  skeletonRows: {
    gap: 10,
    marginTop: 4,
  },
  emptyState: {
    paddingVertical: Spacing.md,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
});
