import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AmountText, Badge, Card } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Budget } from '@/types/domain';

import { useBudgetProgressQuery } from '../hooks/useBudgets';
import {
  formatDaysRemaining,
  getBudgetThresholdState,
} from '../schemas/budgetSchema';

export interface BudgetCardProps {
  budget: Budget;
  onEdit: (budget: Budget) => void;
  onDelete: (budget: Budget) => void;
  onPressTransactions: (budget: Budget) => void;
}

export function BudgetCard({
  budget,
  onEdit,
  onDelete,
  onPressTransactions,
}: BudgetCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const progressQuery = useBudgetProgressQuery(budget.id, expanded);
  const liveProgress = progressQuery.data;

  const spentAmount = liveProgress?.spentAmount ?? budget.spentAmount;
  const limitAmount = liveProgress?.limitAmount ?? budget.limitAmount;
  const daysRemaining = liveProgress?.daysRemaining ?? budget.daysRemaining;
  const periodStart =
    liveProgress?.currentPeriodStart ?? budget.currentPeriodStart;
  const periodEnd = liveProgress?.currentPeriodEnd ?? budget.currentPeriodEnd;
  const currency = liveProgress?.currencyCode || budget.currencyCode || 'VND';

  const threshold = getBudgetThresholdState(spentAmount, limitAmount);

  const statusBadge = (() => {
    switch (threshold.status) {
      case 'EXCEEDED':
        return {
          label: t('budgets.card.exceeded'),
          variant: 'expense' as const,
          barColor: theme.expense,
        };
      case 'WARNING':
        return {
          label: t('budgets.card.nearLimit'),
          variant: 'warning' as const,
          barColor: theme.warning,
        };
      case 'SAFE':
        return {
          label: t('budgets.card.onTrack'),
          variant: 'income' as const,
          barColor: theme.income,
        };
    }
  })();

  const categoryLabel =
    budget.categoryId === null
      ? 'All Expenses'
      : budget.categoryName || 'Expense Category';

  return (
    <Card style={styles.card}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            <Text
              style={[styles.name, { color: theme.text }]}
              numberOfLines={1}
            >
              {budget.name}
            </Text>
            <View style={styles.metaRow}>
              <Ionicons
                name={
                  budget.categoryId === null
                    ? 'apps-outline'
                    : 'pricetag-outline'
                }
                size={13}
                color={theme.textSecondary}
              />
              <Text
                style={[styles.categoryLabel, { color: theme.textSecondary }]}
                numberOfLines={1}
              >
                {categoryLabel}
              </Text>
            </View>
          </View>

          <View style={styles.badgeGroup}>
            <Badge
              label={t(`budgets.period.${budget.period}`)}
              variant="transfer"
              size="sm"
            />
            <Badge
              label={statusBadge.label}
              variant={statusBadge.variant}
              size="sm"
            />
          </View>
        </View>

        {/* Spent / Limit & Remaining / Over */}
        <View style={styles.amountsRow}>
          <View style={styles.spentLimitGroup}>
            <AmountText
              amount={spentAmount}
              currency={currency}
              signed={false}
              size="lg"
              weight="bold"
              tone={
                threshold.status === 'EXCEEDED'
                  ? 'expense'
                  : threshold.status === 'WARNING'
                    ? 'warning'
                    : 'neutral'
              }
            />
            <Text style={[styles.slashText, { color: theme.mutedForeground }]}>
              /
            </Text>
            <AmountText
              amount={limitAmount}
              currency={currency}
              signed={false}
              size="sm"
              weight="medium"
              tone="neutral"
              style={{ color: theme.textSecondary }}
            />
          </View>

          <Text
            style={[
              styles.percentageText,
              Typography.tabularNums,
              { color: statusBadge.barColor },
            ]}
          >
            {threshold.percentage}%
          </Text>
        </View>

        {/* Progress Bar */}
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.round(threshold.cappedPercentage),
          }}
          style={[styles.progressTrack, { backgroundColor: theme.muted }]}
        >
          <View
            style={[
              styles.progressFill,
              {
                width: `${threshold.cappedPercentage}%`,
                backgroundColor: statusBadge.barColor,
              },
            ]}
          />
        </View>

        {/* Left / Over & Days Remaining */}
        <View style={styles.subMetaRow}>
          <View style={styles.remainingWrap}>
            {threshold.isOver ? (
              <>
                <AmountText
                  amount={threshold.overAmount}
                  currency={currency}
                  signed={false}
                  size="sm"
                  weight="semibold"
                  tone="expense"
                />
                <Text
                  style={[styles.remainingSuffix, { color: theme.expense }]}
                >
                  {t('budgets.over')}
                </Text>
              </>
            ) : (
              <>
                <AmountText
                  amount={threshold.remaining}
                  currency={currency}
                  signed={false}
                  size="sm"
                  weight="semibold"
                  tone={threshold.status === 'WARNING' ? 'warning' : 'income'}
                />
                <Text
                  style={[
                    styles.remainingSuffix,
                    {
                      color:
                        threshold.status === 'WARNING'
                          ? theme.warning
                          : theme.income,
                    },
                  ]}
                >
                  {t('budgets.left')}
                </Text>
              </>
            )}
          </View>

          <Text style={[styles.daysLeft, { color: theme.textSecondary }]}>
            {formatDaysRemaining(daysRemaining)}
          </Text>
        </View>

        {/* Expandable Live Progress */}
        <Pressable
          onPress={() => setExpanded((prev) => !prev)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`Toggle live progress for ${budget.name}`}
          style={({ pressed }) => [
            styles.progressToggle,
            {
              backgroundColor: theme.backgroundElement,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View style={styles.progressToggleLeft}>
            <Ionicons
              name="pulse-outline"
              size={15}
              color={theme.accent}
            />
            <Text style={[styles.progressToggleText, { color: theme.text }]}>
              Live Progress
            </Text>
          </View>
          <View style={styles.progressToggleRight}>
            <Text style={[styles.periodDates, { color: theme.mutedForeground }]}>
              {periodStart.slice(0, 10)} – {periodEnd.slice(0, 10)}
            </Text>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={theme.textSecondary}
            />
          </View>
        </Pressable>

        {expanded ? (
          <View
            style={[
              styles.livePanel,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.border,
              },
            ]}
          >
            {progressQuery.isLoading ? (
              <View style={styles.liveLoading}>
                <ActivityIndicator size="small" color={theme.accent} />
                <Text
                  style={[styles.liveNote, { color: theme.textSecondary }]}
                >
                  Fetching live spending progress…
                </Text>
              </View>
            ) : progressQuery.isError ? (
              <View style={styles.liveErrorRow}>
                <Text style={[styles.liveNote, { color: theme.danger }]}>
                  Could not refresh live progress.
                </Text>
                <Pressable
                  onPress={() => {
                    void progressQuery.refetch();
                  }}
                  accessibilityRole="button"
                  hitSlop={8}
                >
                  <Text style={[styles.refreshLink, { color: theme.accent }]}>
                    Retry
                  </Text>
                </Pressable>
              </View>
            ) : liveProgress ? (
              <View style={styles.liveDetails}>
                <View style={styles.liveMetricRow}>
                  <Text
                    style={[
                      styles.liveMetricLabel,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Active Cycle
                  </Text>
                  <Text
                    style={[
                      styles.liveMetricValue,
                      Typography.tabularNums,
                      { color: theme.text },
                    ]}
                  >
                    {liveProgress.currentPeriodStart.slice(0, 10)} →{' '}
                    {liveProgress.currentPeriodEnd.slice(0, 10)}
                  </Text>
                </View>

                <View style={styles.liveMetricRow}>
                  <Text
                    style={[
                      styles.liveMetricLabel,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Exact Usage
                  </Text>
                  <Text
                    style={[
                      styles.liveMetricValue,
                      Typography.tabularNums,
                      { color: theme.text },
                    ]}
                  >
                    {liveProgress.spentPercentage}%{' '}
                    {liveProgress.isOverBudget ? '(Over limit)' : '(Within limit)'}
                  </Text>
                </View>

                <View style={styles.liveFooterRow}>
                  <Pressable
                    onPress={() => {
                      void progressQuery.refetch();
                    }}
                    accessibilityRole="button"
                    hitSlop={8}
                    style={styles.inlineLinkButton}
                  >
                    <Ionicons
                      name="refresh-outline"
                      size={14}
                      color={theme.accent}
                    />
                    <Text style={[styles.refreshLink, { color: theme.accent }]}>
                      {progressQuery.isRefetching
                        ? 'Refreshing…'
                        : 'Refresh progress'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Action Footer */}
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Pressable
          onPress={() => onPressTransactions(budget)}
          accessibilityRole="button"
          accessibilityLabel={`View transactions for ${budget.name}`}
          style={({ pressed }) => [
            styles.footerAction,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons
            name="receipt-outline"
            size={15}
            color={theme.accent}
          />
          <Text style={[styles.footerLabel, { color: theme.accent }]}>
            Transactions
          </Text>
        </Pressable>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <Pressable
          onPress={() => onEdit(budget)}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${budget.name}`}
          style={({ pressed }) => [
            styles.footerAction,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons
            name="create-outline"
            size={15}
            color={theme.textSecondary}
          />
          <Text style={[styles.footerLabel, { color: theme.textSecondary }]}>
            Edit
          </Text>
        </Pressable>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <Pressable
          onPress={() => onDelete(budget)}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${budget.name}`}
          style={({ pressed }) => [
            styles.footerAction,
            pressed && { backgroundColor: theme.expenseSubtle },
          ]}
        >
          <Ionicons name="trash-outline" size={15} color={theme.danger} />
          <Text style={[styles.footerLabel, { color: theme.danger }]}>
            Delete
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 0,
    overflow: 'hidden',
  },
  content: {
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  titleBlock: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  categoryLabel: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
    flexShrink: 1,
  },
  badgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  amountsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  spentLimitGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 5,
    flex: 1,
  },
  slashText: {
    fontSize: Typography.scale.sm.fontSize,
  },
  percentageText: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.bold,
  },
  progressTrack: {
    height: 8,
    borderRadius: Radii.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: Radii.full,
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  remainingWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  remainingSuffix: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  daysLeft: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.medium,
  },
  progressToggle: {
    minHeight: 36,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  progressToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressToggleText: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  progressToggleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  periodDates: {
    fontSize: 11,
  },
  livePanel: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.sm + 2,
  },
  liveLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  liveErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  liveNote: {
    fontSize: Typography.scale.xs.fontSize,
  },
  liveDetails: {
    gap: 6,
  },
  liveMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  liveMetricLabel: {
    fontSize: Typography.scale.xs.fontSize,
  },
  liveMetricValue: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  liveFooterRow: {
    alignItems: 'flex-end',
    paddingTop: 2,
  },
  inlineLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  refreshLink: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerAction: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  footerLabel: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 24,
  },
});
