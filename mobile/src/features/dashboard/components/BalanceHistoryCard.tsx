import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText, Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toDecimal } from '@/lib/money';
import type { BalanceHistory } from '@/types/domain';

import { buildBalanceChartBars } from '../utils/dashboardFormatters';

export interface BalanceHistoryCardProps {
  history?: BalanceHistory;
  currency: string;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

const CHART_HEIGHT = 128;

export function BalanceHistoryCard({
  history,
  currency,
  isLoading,
  isError,
  onRetry,
}: BalanceHistoryCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  if (isLoading) {
    return (
      <Card style={styles.card}>
        <Skeleton width={140} height={18} />
        <Skeleton width={220} height={14} />
        <Skeleton width="100%" height={CHART_HEIGHT} style={styles.skeletonChart} />
      </Card>
    );
  }

  if (isError) {
    return (
      <Card style={styles.card}>
        <Text style={[styles.title, { color: theme.text }]}>
          {t('dashboard.balanceHistory')}
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {t('dashboard.balanceHistoryError')}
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

  const points = history?.points ?? [];
  const series = buildBalanceChartBars(points);
  const netChangeDecimal = toDecimal(history?.netChange ?? '0');
  const netChangeVariant = netChangeDecimal.gt(0)
    ? 'income'
    : netChangeDecimal.lt(0)
      ? 'expense'
      : 'muted';

  const matchedIndex = selectedDate
    ? series.bars.findIndex((bar) => bar.point.date === selectedDate)
    : -1;
  const activeIndex =
    matchedIndex >= 0 ? matchedIndex : series.bars.length - 1;
  const activeBar = series.bars[activeIndex];

  const firstBar = series.bars[0];
  const middleBar =
    series.bars.length > 2
      ? series.bars[Math.floor(series.bars.length / 2)]
      : undefined;
  const lastBar =
    series.bars.length > 1 ? series.bars[series.bars.length - 1] : undefined;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: theme.text }]}>
            {t('dashboard.balanceHistory')}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {history?.accountName ?? t('dashboard.allActiveAccounts')}
          </Text>
        </View>

        {history ? (
          <Badge
            label={
              netChangeDecimal.isZero()
                ? t('dashboard.trendFlat')
                : netChangeDecimal.gt(0)
                  ? t('dashboard.trendUp')
                  : t('dashboard.trendDown')
            }
            variant={netChangeVariant}
            size="sm"
          />
        ) : null}
      </View>

      {series.bars.length === 0 ? (
        <EmptyState
          icon="analytics-outline"
          title={t('common.noData')}
          description={t('dashboard.balanceHistoryEmpty')}
          style={styles.emptyState}
        />
      ) : (
        <>
          {/* Opening / Closing / Net Change strip */}
          {history ? (
            <View
              style={[
                styles.summaryStrip,
                { backgroundColor: theme.muted, borderColor: theme.border },
              ]}
            >
              <View style={styles.summaryCol}>
                <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                  {t('dashboard.opening')}
                </Text>
                <AmountText
                  amount={history.openingBalance}
                  currency={currency}
                  signed={false}
                  tone="neutral"
                  size="xs"
                  weight="semibold"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                />
              </View>
              <View style={styles.summaryCol}>
                <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                  {t('dashboard.closing')}
                </Text>
                <AmountText
                  amount={history.closingBalance}
                  currency={currency}
                  signed={false}
                  tone="neutral"
                  size="xs"
                  weight="semibold"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                />
              </View>
              <View style={styles.summaryCol}>
                <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                  {t('dashboard.netChange')}
                </Text>
                <AmountText
                  amount={history.netChange}
                  currency={currency}
                  signed
                  size="xs"
                  weight="semibold"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                />
              </View>
            </View>
          ) : null}

          {/* Selected point inspector */}
          {activeBar ? (
            <View style={styles.inspectorRow}>
              <Text style={[styles.inspectorDate, { color: theme.textSecondary }]}>
                {activeBar.label}
              </Text>
              <AmountText
                amount={activeBar.point.balance}
                currency={currency}
                signed={false}
                tone="neutral"
                size="sm"
                weight="bold"
              />
            </View>
          ) : null}

          {/* Interactive pure-View column trend chart */}
          <View
            style={[
              styles.chartContainer,
              { borderBottomColor: theme.chartGrid },
            ]}
          >
            {series.bars.map((bar, index) => {
              const isSelected = index === activeIndex;
              const barColor = bar.isNegative
                ? theme.expense
                : isSelected
                  ? theme.accent
                  : theme.chart1;

              return (
                <Pressable
                  key={bar.point.date}
                  onPress={() => setSelectedDate(bar.point.date)}
                  accessibilityRole="button"
                  accessibilityLabel={`${bar.label} balance`}
                  accessibilityState={{ selected: isSelected }}
                  style={styles.barTouchTarget}
                >
                  <View
                    style={[
                      styles.bar,
                      {
                        height: Math.max(
                          Math.round(bar.heightRatio * (CHART_HEIGHT - 12)),
                          10,
                        ),
                        backgroundColor: barColor,
                        opacity: isSelected ? 1 : 0.65,
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* X-axis range labels */}
          <View style={styles.axisRow}>
            <Text style={[styles.axisLabel, { color: theme.mutedForeground }]}>
              {firstBar?.label ?? ''}
            </Text>
            {middleBar ? (
              <Text style={[styles.axisLabel, { color: theme.mutedForeground }]}>
                {middleBar.label}
              </Text>
            ) : null}
            <Text style={[styles.axisLabel, { color: theme.mutedForeground }]}>
              {lastBar?.label ?? ''}
            </Text>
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
  summaryStrip: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: Spacing.sm,
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  inspectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inspectorDate: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.medium,
  },
  chartContainer: {
    height: CHART_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    paddingTop: 8,
    borderBottomWidth: 1,
  },
  barTouchTarget: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 20,
    minWidth: 4,
    borderTopLeftRadius: Radii.sm,
    borderTopRightRadius: Radii.sm,
  },
  axisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  axisLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  skeletonChart: {
    marginTop: 6,
  },
  emptyState: {
    paddingVertical: Spacing.md,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
});
