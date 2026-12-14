import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type BadgeVariant = 'income' | 'expense' | 'warning' | 'transfer' | 'muted';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export function Badge({
  label,
  variant = 'muted',
  size = 'md',
  icon,
  accessibilityLabel,
  style,
  textStyle,
  testID,
}: BadgeProps) {
  const theme = useTheme();

  const colors = (() => {
    switch (variant) {
      case 'income':
        return { bg: theme.incomeSubtle, text: theme.income };
      case 'expense':
        return { bg: theme.expenseSubtle, text: theme.expense };
      case 'warning':
        return { bg: theme.warningSubtle, text: theme.warning };
      case 'transfer':
        return { bg: theme.transferSubtle, text: theme.transfer };
      case 'muted':
        return { bg: theme.muted, text: theme.mutedForeground };
    }
  })();

  const isSmall = size === 'sm';

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.base,
        {
          backgroundColor: colors.bg,
          paddingHorizontal: isSmall ? Spacing.sm : 10,
          paddingVertical: isSmall ? 2 : 4,
        },
        style,
      ]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          {
            color: colors.text,
            fontSize: isSmall ? Typography.scale.xs.fontSize : Typography.scale.sm.fontSize,
            lineHeight: isSmall ? Typography.scale.xs.lineHeight : Typography.scale.sm.lineHeight,
          },
          textStyle,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: Radii.full,
    gap: Spacing.xs,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: Typography.weights.semibold,
  },
});
