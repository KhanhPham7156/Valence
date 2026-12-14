import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Input } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  loginSchema,
  type LoginFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useTheme } from '@/hooks/use-theme';
import { isApiError, normalizeApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';

export default function LoginScreen() {
  const theme = useTheme();
  const login = useAuthStore((state) => state.login);
  const [apiError, setApiError] = useState<string | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      usernameOrEmail: '',
      password: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null);
    try {
      await login({
        usernameOrEmail: values.usernameOrEmail,
        password: values.password,
      });
    } catch (error) {
      const normalized = isApiError(error) ? error : normalizeApiError(error);
      setApiError(normalized.message);
    }
  });

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View
              style={[
                styles.brandBadge,
                { backgroundColor: theme.primary },
              ]}
            >
              <Ionicons name="wallet-outline" size={26} color={theme.onPrimary} />
            </View>
            <Text style={[styles.brandTitle, { color: theme.text }]}>
              Valence
            </Text>
            <Text style={[styles.brandSubtitle, { color: theme.textSecondary }]}>
              Sign in to manage your personal finances
            </Text>
          </View>

          <Card padding="lg" style={styles.card}>
            {apiError ? (
              <View
                accessibilityRole="alert"
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: theme.expenseSubtle,
                    borderColor: theme.danger,
                  },
                ]}
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={theme.danger}
                />
                <Text style={[styles.errorText, { color: theme.danger }]}>
                  {apiError}
                </Text>
              </View>
            ) : null}

            <View style={styles.fields}>
              <Controller
                control={control}
                name="usernameOrEmail"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Username or Email"
                    placeholder="you@example.com"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                    textContentType="username"
                    returnKeyType="next"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      onChange(text);
                    }}
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    error={errors.usernameOrEmail?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    ref={passwordRef}
                    label="Password"
                    placeholder="Enter your password"
                    secureToggle
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="password"
                    textContentType="password"
                    returnKeyType="done"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      onChange(text);
                    }}
                    onSubmitEditing={() => {
                      void onSubmit();
                    }}
                    error={errors.password?.message}
                  />
                )}
              />
            </View>

            <Button
              title="Sign In"
              variant="primary"
              fullWidth
              loading={isSubmitting}
              onPress={() => {
                void onSubmit();
              }}
            />
          </Card>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: theme.textSecondary }]}>
              Don&apos;t have an account?
            </Text>
            <Link href="/(auth)/register" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Create an account"
                hitSlop={8}
                style={styles.footerLinkButton}
              >
                <Text style={[styles.footerLink, { color: theme.accent }]}>
                  Create account
                </Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  header: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  brandBadge: {
    width: 56,
    height: 56,
    borderRadius: Radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  brandTitle: {
    fontSize: Typography.scale.xxl.fontSize,
    lineHeight: Typography.scale.xxl.lineHeight,
    fontWeight: Typography.weights.bold,
  },
  brandSubtitle: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    textAlign: 'center',
  },
  card: {
    gap: Spacing.lg,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 4,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  fields: {
    gap: Spacing.md,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  footerText: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
  },
  footerLinkButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  footerLink: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
});
