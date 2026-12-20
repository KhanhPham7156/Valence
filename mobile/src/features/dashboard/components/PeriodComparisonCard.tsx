import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, Skeleton, type BadgeVariant } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toDecimal } from '@/lib/money';
import type { ComparisonMetricDelta, PeriodComparison } from '@/types/domain';

import {
  formatDeltaPercentage,
  formatPeriodRangeLabel,
} from '../utils/dashboardFormatters';

export interface PeriodComparisonCardProps {
  comparison?: PeriodComparison;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

interface MetricRowConfig {
  key: string;
  label: string;
  delta: ComparisonMetricDelta;
  /** When true, a decrease is semantically positive (e.g. lower expenses). */
  invertSemantics?: boolean;
}

function resolveDeltaVariant(
  percentageChange: ComparisonMetricDelta['percentageChange'],
  invertSemantics = false,
): BadgeVariant {
  const value = toDecimal(percentageChange);
  if (value.isZero()) {
    return 'muted';
  }
  const isFavorable = invertSemantics ? value.isNegative() : value.isPositive();
  return isFavorable ? 'income' : 'expense';
}

export function PeriodComparisonCard({
  comparison,
  isLoading,
  isError,
  onRetry,
}: PeriodComparisonCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <Card style={styles.card}>
        <Skeleton width={150} height={18} />
        <Skeleton width={200} height={14} style={styles.skeletonSubtitle} />
        <View style={styles.grid}>
          <Skeleton width="48%" height={56} />
          <Skeleton width="48%" height={56} />
          <Skeleton width="48%" height={56} />
          <Skeleton width="48%" height={56} />
        </View>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card style={styles.card}>
        <Text style={[styles.title, { color: theme.text }]}>
          {t('dashboard.periodComparison')}
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {t('dashboard.periodComparisonError')}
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

  if (!comparison) {
    return null;
  }

  const metrics: MetricRowConfig[] = [
    { key: 'income', label: t('common.income'), delta: comparison.income },
    {
      key: 'expense',
      label: t('dashboard.expenses'),
      delta: comparison.expense,
      invertSemantics: true,
    },
    {
      key: 'netCashFlow',
      label: t('dashboard.netCashFlow'),
      delta: comparison.netCashFlow,
    },
    {
      key: 'savingsRate',
      label: t('dashboard.savingsRate'),
      delta: comparison.savingsRate,
    },
  ];

  const prevRange = formatPeriodRangeLabel(
    comparison.previousPeriod.startDate,
    comparison.previousPeriod.endDate,
  );
  const txChange = comparison.transactionCountChange;
  const txChangeLabel =
    txChange === 0
      ? t('dashboard.sameTxVolume')
      : t('dashboard.txDelta', {
          delta: `${txChange > 0 ? '+' : ''}${txChange}`,
        });

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: theme.text }]}>
            {t('dashboard.periodComparison')}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {t('dashboard.comparedTo', { range: prevRange })}
          </Text>
        </View>
        <Badge label={txChangeLabel} variant="muted" size="sm" />
      </View>

      <View style={styles.grid}>
        {metrics.map((metric) => {
          const variant = resolveDeltaVariant(
            metric.delta.percentageChange,
            metric.invertSemantics,
          );
          const pct = toDecimal(metric.delta.percentageChange);
          const iconName = pct.isZero()
            ? 'remove-outline'
            : pct.isPositive()
              ? 'trending-up'
              : 'trending-down';
          const iconColor =
            variant === 'income'
              ? theme.income
              : variant === 'expense'
                ? theme.expense
                : theme.mutedForeground;

          return (
            <View
              key={metric.key}
              style={[
                styles.cell,
                { backgroundColor: theme.muted, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.cellLabel, { color: theme.textSecondary }]}>
                {metric.label}
              </Text>
              <Badge
                label={formatDeltaPercentage(metric.delta.percentageChange)}
                variant={variant}
                size="sm"
                icon={<Ionicons name={iconName} size={13} color={iconColor} />}
                textStyle={Typography.tabularNums}
              />
            </View>
          );
        })}
      </View>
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: 4,
  },
  cell: {
    width: '48%',
    flexGrow: 1,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  cellLabel: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  skeletonSubtitle: {
    marginBottom: 4,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
});
