import Ionicons from '@expo/vector-icons/Ionicons';
import type { Decimal } from 'decimal.js';
import { StyleSheet, Text, View } from 'react-native';

import { AmountText, Badge, Button, Card, Skeleton } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toDecimal } from '@/lib/money';
import type { AnalyticsSummary } from '@/types/domain';

import { formatSavingsRate } from '../utils/dashboardFormatters';

export interface SummaryHeroCardProps {
  netWorth: Decimal;
  activeAccountCount: number;
  summary?: AnalyticsSummary;
  currency: string;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function SummaryHeroCard({
  netWorth,
  activeAccountCount,
  summary,
  currency,
  isLoading,
  isError,
  onRetry,
}: SummaryHeroCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <Card elevated style={styles.card}>
        <Skeleton width={110} height={14} />
        <Skeleton width="65%" height={32} style={styles.skeletonHero} />
        <Skeleton width={140} height={20} style={styles.skeletonMeta} />
        <View style={styles.metricsRow}>
          <Skeleton width="48%" height={68} />
          <Skeleton width="48%" height={68} />
        </View>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card style={styles.card}>
        <Text style={[styles.errorTitle, { color: theme.text }]}>
          {t('dashboard.summaryError')}
        </Text>
        <Text style={[styles.errorSubtitle, { color: theme.textSecondary }]}>
          {t('common.connectionError')}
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

  const totalIncome = summary?.totalIncome ?? '0';
  const totalExpense = summary?.totalExpense ?? '0';
  const netCashFlow = summary?.netCashFlow ?? '0';
  const savingsRateDecimal = toDecimal(summary?.savingsRate ?? '0');
  const savingsBadgeVariant = savingsRateDecimal.gt(0)
    ? 'income'
    : savingsRateDecimal.lt(0)
      ? 'expense'
      : 'muted';

  return (
    <Card elevated style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.balanceHeader}>
          <Text style={[styles.eyebrow, { color: theme.textSecondary }]}>
            {t('dashboard.totalBalance')}
          </Text>
          <Text style={[styles.accountMeta, { color: theme.mutedForeground }]}>
            {activeAccountCount === 1
              ? t('dashboard.activeAccountsSingular', {
                  count: activeAccountCount,
                })
              : t('dashboard.activeAccountsPlural', {
                  count: activeAccountCount,
                })}
          </Text>
        </View>

        <Badge
          label={t('dashboard.savingsBadge', {
            rate: formatSavingsRate(savingsRateDecimal),
          })}
          variant={savingsBadgeVariant}
          size="sm"
        />
      </View>

      <AmountText
        amount={netWorth}
        currency={currency}
        signed={false}
        tone="neutral"
        size="xxl"
        weight="bold"
        style={styles.netWorthValue}
      />

      <View style={[styles.netFlowRow, { borderBottomColor: theme.border }]}>
        <Text style={[styles.netFlowLabel, { color: theme.textSecondary }]}>
          {t('dashboard.netCashFlow')}
        </Text>
        <AmountText
          amount={netCashFlow}
          currency={currency}
          signed
          size="base"
          weight="semibold"
        />
      </View>

      <View style={styles.metricsRow}>
        <View
          style={[
            styles.metricTile,
            { backgroundColor: theme.incomeSubtle, borderColor: theme.border },
          ]}
        >
          <View style={styles.tileHeader}>
            <Ionicons name="arrow-down-circle" size={16} color={theme.income} />
            <Text style={[styles.tileLabel, { color: theme.textSecondary }]}>
              {t('common.income')}
            </Text>
          </View>
          <AmountText
            amount={totalIncome}
            currency={currency}
            transactionType="INCOME"
            size="md"
            weight="bold"
            numberOfLines={1}
            adjustsFontSizeToFit
          />
        </View>

        <View
          style={[
            styles.metricTile,
            { backgroundColor: theme.expenseSubtle, borderColor: theme.border },
          ]}
        >
          <View style={styles.tileHeader}>
            <Ionicons name="arrow-up-circle" size={16} color={theme.expense} />
            <Text style={[styles.tileLabel, { color: theme.textSecondary }]}>
              {t('dashboard.expenses')}
            </Text>
          </View>
          <AmountText
            amount={totalExpense}
            currency={currency}
            transactionType="EXPENSE"
            size="md"
            weight="bold"
            numberOfLines={1}
            adjustsFontSizeToFit
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  balanceHeader: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  accountMeta: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  netWorthValue: {
    marginTop: 2,
  },
  netFlowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  netFlowLabel: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: 4,
  },
  metricTile: {
    flex: 1,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tileLabel: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  skeletonHero: {
    marginTop: 6,
  },
  skeletonMeta: {
    marginBottom: 8,
  },
  errorTitle: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  errorSubtitle: {
    fontSize: Typography.scale.sm.fontSize,
    marginBottom: Spacing.sm,
  },
  retryButton: {
    alignSelf: 'flex-start',
  },
});
