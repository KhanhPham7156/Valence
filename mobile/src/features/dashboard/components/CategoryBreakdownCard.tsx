import { StyleSheet, Text, View } from 'react-native';

import { AmountText, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { CategoryAnalytics, TopCategories } from '@/types/domain';

import { buildSpendingMixSegments } from '../utils/dashboardFormatters';

export interface CategoryBreakdownCardProps {
  analytics?: CategoryAnalytics;
  topCategories?: TopCategories;
  currency: string;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function CategoryBreakdownCard({
  analytics,
  topCategories,
  currency,
  isLoading,
  isError,
  onRetry,
}: CategoryBreakdownCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <Card style={styles.card}>
        <Skeleton width={160} height={18} />
        <Skeleton width="100%" height={14} borderRadius={Radii.full} />
        <View style={styles.skeletonList}>
          <Skeleton width="100%" height={36} />
          <Skeleton width="100%" height={36} />
          <Skeleton width="100%" height={36} />
        </View>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card style={styles.card}>
        <Text style={[styles.title, { color: theme.text }]}>
          {t('dashboard.categoryBreakdown')}
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {t('dashboard.categoryBreakdownError')}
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

  const chartPalette = [
    theme.chart1,
    theme.chart2,
    theme.chart3,
    theme.chart4,
    theme.chart5,
  ] as const;

  const sourceCategories =
    (topCategories?.categories && topCategories.categories.length > 0
      ? topCategories.categories
      : analytics?.categories) ?? [];

  const totalExpense = topCategories?.totalExpense ?? analytics?.totalAmount ?? '0';
  const segments = buildSpendingMixSegments(sourceCategories, chartPalette);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: theme.text }]}>
            {t('dashboard.categoryBreakdown')}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {t('dashboard.topExpenseCategories')}
          </Text>
        </View>
        {segments.length > 0 ? (
          <AmountText
            amount={totalExpense}
            currency={currency}
            signed={false}
            tone="neutral"
            size="sm"
            weight="semibold"
          />
        ) : null}
      </View>

      {segments.length === 0 ? (
        <EmptyState
          icon="pie-chart-outline"
          title={t('common.noData')}
          description={t('dashboard.categoryBreakdownEmpty')}
          style={styles.emptyState}
        />
      ) : (
        <>
          {/* Proportional segmented bar */}
          <View
            accessibilityRole="image"
            accessibilityLabel="Category spending breakdown bar"
            style={[
              styles.segmentedBar,
              { backgroundColor: theme.muted, borderColor: theme.border },
            ]}
          >
            {segments.map((segment) => (
              <View
                key={segment.item.categoryId}
                style={[
                  styles.barSlice,
                  {
                    flex: Math.max(segment.sharePercent, 1),
                    backgroundColor: segment.color,
                  },
                ]}
              />
            ))}
          </View>

          {/* Ranked category rows */}
          <View style={styles.list}>
            {segments.map((segment) => (
              <View key={segment.item.categoryId} style={styles.row}>
                <View style={styles.rowTop}>
                  <View style={styles.categoryMeta}>
                    <View
                      style={[styles.dot, { backgroundColor: segment.color }]}
                    />
                    <Text
                      style={[styles.categoryName, { color: theme.text }]}
                      numberOfLines={1}
                    >
                      {segment.item.categoryName}
                    </Text>
                    <Text
                      style={[
                        styles.txCount,
                        { color: theme.mutedForeground },
                      ]}
                    >
                      ({segment.item.transactionCount})
                    </Text>
                  </View>

                  <View style={styles.rowRight}>
                    <AmountText
                      amount={segment.item.amount}
                      currency={currency}
                      signed={false}
                      tone="neutral"
                      size="sm"
                      weight="semibold"
                    />
                    <Text
                      style={[
                        styles.shareText,
                        Typography.tabularNums,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {segment.sharePercent}%
                    </Text>
                  </View>
                </View>

                <View
                  style={[styles.track, { backgroundColor: theme.muted }]}
                >
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${Math.min(Math.max(segment.sharePercent, 2), 100)}%`,
                        backgroundColor: segment.color,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </>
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
    alignItems: 'flex-start',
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
  segmentedBar: {
    flexDirection: 'row',
    height: 12,
    borderRadius: Radii.full,
    overflow: 'hidden',
    borderWidth: 1,
    gap: 2,
    marginTop: 4,
  },
  barSlice: {
    height: '100%',
  },
  list: {
    gap: 12,
    marginTop: Spacing.xs,
  },
  row: {
    gap: 6,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  categoryMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radii.full,
  },
  categoryName: {
    flexShrink: 1,
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  txCount: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  shareText: {
    minWidth: 34,
    textAlign: 'right',
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  track: {
    height: 6,
    borderRadius: Radii.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radii.full,
  },
  skeletonList: {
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
