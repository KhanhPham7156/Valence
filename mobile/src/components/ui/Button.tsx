import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonVariant = 'primary' | 'navy' | 'secondary' | 'destructive' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  title: string;
  loadingTitle?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const SIZE_STYLES: Record<
  ButtonSize,
  { minHeight: number; paddingHorizontal: number; fontSize: number; lineHeight: number }
> = {
  sm: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  md: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
  },
  lg: {
    minHeight: 48,
    paddingHorizontal: Spacing.lg,
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
  },
};

export function Button({
  title,
  loadingTitle,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  accessibilityLabel,
  style,
  textStyle,
  onPress,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled || loading;
  const sizeSpec = SIZE_STYLES[size];

  const palette = (() => {
    switch (variant) {
      case 'primary':
        return {
          backgroundColor: theme.accent,
          textColor: theme.onAccent,
          borderColor: 'transparent',
          borderWidth: 1,
        };
      case 'navy':
        return {
          backgroundColor: theme.primary,
          textColor: theme.onPrimary,
          borderColor: 'transparent',
          borderWidth: 1,
        };
      case 'secondary':
        return {
          backgroundColor: 'transparent',
          textColor: theme.text,
          borderColor: theme.inputBorder,
          borderWidth: 1,
        };
      case 'destructive':
        return {
          backgroundColor: theme.danger,
          textColor: theme.onDanger,
          borderColor: 'transparent',
          borderWidth: 1,
        };
      case 'ghost':
        return {
          backgroundColor: 'transparent',
          textColor: theme.mutedForeground,
          borderColor: 'transparent',
          borderWidth: 1,
        };
    }
  })();

  const displayLabel = loading && loadingTitle ? loadingTitle : title;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: sizeSpec.minHeight,
          paddingHorizontal: sizeSpec.paddingHorizontal,
          backgroundColor:
            isDisabled && variant !== 'ghost'
              ? theme.muted
              : (variant === 'ghost' || variant === 'secondary') && pressed
                ? theme.muted
                : palette.backgroundColor,
          borderColor: isDisabled ? theme.border : palette.borderColor,
          borderWidth: palette.borderWidth,
          opacity: pressed && !isDisabled ? 0.88 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
      {...rest}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator
            size="small"
            color={isDisabled && variant !== 'ghost' ? theme.mutedForeground : palette.textColor}
          />
        ) : leftIcon ? (
          <View style={styles.iconSlot}>{leftIcon}</View>
        ) : null}
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            {
              color:
                isDisabled && variant !== 'ghost'
                  ? theme.mutedForeground
                  : palette.textColor,
              fontSize: sizeSpec.fontSize,
              lineHeight: sizeSpec.lineHeight,
            },
            textStyle,
          ]}
        >
          {displayLabel}
        </Text>
        {!loading && rightIcon ? <View style={styles.iconSlot}>{rightIcon}</View> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: Typography.weights.semibold,
  },
});
