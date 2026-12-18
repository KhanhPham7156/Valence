import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Transaction } from '@/types/domain';

export interface TransactionRowProps {
  transaction: Transaction;
  fallbackCurrency?: string;
  showDate?: boolean;
  onPress: (transaction: Transaction) => void;
}

export function TransactionRow({
  transaction,
  fallbackCurrency = 'VND',
  showDate = false,
  onPress,
}: TransactionRowProps) {
  const theme = useTheme();
  const isIncome = transaction.categoryType === 'INCOME';
  const badgeBg = isIncome ? theme.incomeSubtle : theme.expenseSubtle;
  const iconColor = isIncome ? theme.income : theme.expense;

  const trimmedMerchant = transaction.merchant?.trim();
  const primaryLabel = trimmedMerchant || transaction.categoryName;
  const metaParts: string[] = [];

  if (trimmedMerchant) {
    metaParts.push(transaction.categoryName);
  }
  metaParts.push(transaction.accountName);
  if (showDate) {
    metaParts.push(transaction.transactionDate.slice(0, 10));
  }

  const secondaryLabel = metaParts.join(' · ');
  const noteSnippet = transaction.description?.trim();

  return (
    <Pressable
      onPress={() => onPress(transaction)}
      accessibilityRole="button"
      accessibilityLabel={`${primaryLabel}, ${secondaryLabel}`}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? theme.backgroundElement : theme.card,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: badgeBg }]}>
        <Ionicons
          name={isIncome ? 'arrow-down' : 'arrow-up'}
          size={18}
          color={iconColor}
        />
      </View>

      <View style={styles.body}>
        <Text
          style={[styles.primaryLabel, { color: theme.text }]}
          numberOfLines={1}
        >
          {primaryLabel}
        </Text>
        <Text
          style={[styles.secondaryLabel, { color: theme.textSecondary }]}
          numberOfLines={1}
        >
          {secondaryLabel}
        </Text>
        {noteSnippet ? (
          <Text
            style={[styles.noteSnippet, { color: theme.mutedForeground }]}
            numberOfLines={1}
          >
            {noteSnippet}
          </Text>
        ) : null}
      </View>

      <View style={styles.trailing}>
        <AmountText
          amount={transaction.amount}
          currency={transaction.currencyCode || fallbackCurrency}
          transactionType={transaction.categoryType}
          size="sm"
          weight="semibold"
        />
        <Ionicons
          name="chevron-forward"
          size={16}
          color={theme.mutedForeground}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.lg,
    borderWidth: 1,
    gap: Spacing.sm + 4,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 2,
  },
  primaryLabel: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  secondaryLabel: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  noteSnippet: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
