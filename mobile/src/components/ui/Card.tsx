import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type CardPadding = 'none' | 'sm' | 'md' | 'lg';
export type CardVariant = 'default' | 'muted';

export interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  padding?: CardPadding;
  elevated?: boolean;
  onPress?: PressableProps['onPress'];
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const PADDING_MAP: Record<CardPadding, number> = {
  none: 0,
  sm: Spacing.sm,
  md: 20,
  lg: Spacing.lg,
};

export function Card({
  children,
  variant = 'default',
  padding = 'md',
  elevated = false,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: CardProps) {
  const theme = useTheme();
  const baseStyle: ViewStyle = {
    backgroundColor: variant === 'muted' ? theme.muted : theme.card,
    borderColor: theme.border,
    padding: PADDING_MAP[padding],
  };

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          styles.base,
          styles.interactive,
          elevated && styles.elevated,
          baseStyle,
          pressed && { borderColor: theme.accent, opacity: 0.94 },
          disabled && styles.disabled,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      style={[styles.base, elevated && styles.elevated, baseStyle, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  elevated: {
    shadowColor: '#09090B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  interactive: {
    minHeight: 44,
  },
  disabled: {
    opacity: 0.5,
  },
});
