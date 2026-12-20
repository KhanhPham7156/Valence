import {
  Text,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from 'react-native';

import { Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  formatCurrency,
  formatSignedAmount,
  toDecimal,
  type MoneyInput,
} from '@/lib/money';
import type { CategoryType } from '@/types/domain';

export type AmountTone = 'auto' | 'income' | 'expense' | 'neutral' | 'transfer' | 'warning';
export type AmountSize = keyof typeof Typography.scale;
export type AmountWeight = keyof typeof Typography.weights;

export interface AmountTextProps extends Omit<TextProps, 'children' | 'style'> {
  amount: MoneyInput;
  currency?: string;
  locale?: string;
  signed?: boolean;
  showPlus?: boolean;
  tone?: AmountTone;
  transactionType?: CategoryType;
  size?: AmountSize;
  weight?: AmountWeight;
  style?: StyleProp<TextStyle>;
}

export function AmountText({
  amount,
  currency = 'VND',
  locale = 'vi-VN',
  signed = true,
  showPlus = true,
  tone = 'auto',
  transactionType,
  size = 'md',
  weight = 'semibold',
  style,
  accessibilityLabel,
  ...rest
}: AmountTextProps) {
  const theme = useTheme();
  const rawDecimal = toDecimal(amount);

  const effectiveDecimal = (() => {
    if (!transactionType) {
      return rawDecimal;
    }
    if (rawDecimal.isZero()) {
      return rawDecimal.abs();
    }
    if (transactionType === 'EXPENSE') {
      return rawDecimal.abs().neg();
    }
    return rawDecimal.abs();
  })();

  const formatted = signed
    ? formatSignedAmount(effectiveDecimal, currency, locale, { showPlus })
    : formatCurrency(effectiveDecimal, currency, locale);

  const resolvedTone: Exclude<AmountTone, 'auto'> = (() => {
    if (tone !== 'auto') {
      return tone;
    }
    if (transactionType === 'INCOME') {
      return 'income';
    }
    if (transactionType === 'EXPENSE') {
      return 'expense';
    }
    if (effectiveDecimal.isZero()) {
      return 'neutral';
    }
    return effectiveDecimal.isPositive() ? 'income' : 'expense';
  })();

  const color = (() => {
    switch (resolvedTone) {
      case 'income':
        return theme.income;
      case 'expense':
        return theme.expense;
      case 'transfer':
        return theme.transfer;
      case 'warning':
        return theme.warning;
      case 'neutral':
        return theme.text;
    }
  })();

  const scale = Typography.scale[size];

  return (
    <Text
      accessibilityLabel={accessibilityLabel ?? formatted}
      style={[
        Typography.tabularNums,
        {
          color,
          fontSize: scale.fontSize,
          lineHeight: scale.lineHeight,
          fontWeight: Typography.weights[weight],
        },
        style,
      ]}
      {...rest}
    >
      {formatted}
    </Text>
  );
}
