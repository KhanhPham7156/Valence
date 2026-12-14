import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  secureToggle?: boolean;
  numeric?: boolean;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export const Input = forwardRef<ComponentRef<typeof TextInput>, InputProps>(function Input(
  {
    label,
    required = false,
    error,
    helperText,
    secureToggle = false,
    numeric = false,
    leftAdornment,
    rightAdornment,
    containerStyle,
    inputStyle,
    secureTextEntry,
    keyboardType,
    inputMode,
    editable = true,
    onFocus,
    onBlur,
    accessibilityLabel,
    ...rest
  },
  ref,
) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [passwordHidden, setPasswordHidden] = useState(true);

  const isSecure = secureToggle ? passwordHidden : Boolean(secureTextEntry);
  const resolvedKeyboardType = keyboardType ?? (numeric ? 'decimal-pad' : 'default');
  const resolvedInputMode = inputMode ?? (numeric ? 'decimal' : undefined);

  const borderColor = error
    ? theme.danger
    : focused
      ? theme.ring
      : theme.inputBorder;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <Text style={[styles.label, { color: theme.text }]}>
          {label}
          {required ? (
            <Text style={{ color: theme.expense }}> *</Text>
          ) : null}
        </Text>
      ) : null}

      <View
        style={[
          styles.fieldWrapper,
          {
            backgroundColor: editable ? theme.card : theme.muted,
            borderColor,
          },
        ]}
      >
        {leftAdornment ? <View style={styles.adornment}>{leftAdornment}</View> : null}

        <TextInput
          ref={ref}
          editable={editable}
          secureTextEntry={isSecure}
          keyboardType={resolvedKeyboardType}
          inputMode={resolvedInputMode}
          placeholderTextColor={theme.mutedForeground}
          accessibilityLabel={accessibilityLabel ?? label}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            { color: editable ? theme.text : theme.mutedForeground },
            numeric && Typography.tabularNums,
            inputStyle,
          ]}
          {...rest}
        />

        {secureToggle ? (
          <Pressable
            onPress={() => setPasswordHidden((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={passwordHidden ? 'Show password' : 'Hide password'}
            hitSlop={4}
            style={styles.toggleButton}
          >
            <Ionicons
              name={passwordHidden ? 'eye-outline' : 'eye-off-outline'}
              size={18}
              color={theme.mutedForeground}
            />
          </Pressable>
        ) : rightAdornment ? (
          <View style={styles.adornment}>{rightAdornment}</View>
        ) : null}
      </View>

      {error ? (
        <Text
          accessibilityRole="alert"
          style={[styles.feedback, { color: theme.expense }]}
        >
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[styles.feedback, { color: theme.mutedForeground }]}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  fieldWrapper: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: Radii.lg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm + 4,
    gap: Spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 42,
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    paddingVertical: Spacing.sm,
  },
  adornment: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleButton: {
    minWidth: 44,
    minHeight: 44,
    marginRight: -Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedback: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
});
