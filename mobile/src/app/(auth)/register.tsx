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
  registerSchema,
  toRegisterRequest,
  type RegisterFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useTheme } from '@/hooks/use-theme';
import { isApiError, normalizeApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';

export default function RegisterScreen() {
  const theme = useTheme();
  const register = useAuthStore((state) => state.register);
  const [apiError, setApiError] = useState<string | null>(null);

  const usernameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmPasswordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null);
    try {
      await register(toRegisterRequest(values));
    } catch (error) {
      const normalized = isApiError(error) ? error : normalizeApiError(error);
      const detailMessages = normalized.details
        ? Object.values(normalized.details).filter(Boolean)
        : [];
      setApiError(
        detailMessages.length > 0 ? detailMessages.join('\n') : normalized.message,
      );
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
            <View style={[styles.brandBadge, { backgroundColor: theme.primary }]}>
              <Ionicons name="person-add-outline" size={24} color={theme.onPrimary} />
            </View>
            <Text style={[styles.brandTitle, { color: theme.text }]}>
              Create Account
            </Text>
            <Text style={[styles.brandSubtitle, { color: theme.textSecondary }]}>
              Start tracking accounts, budgets, and spending with Valence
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
                name="fullName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Full Name (optional)"
                    placeholder="Alex Nguyen"
                    autoCapitalize="words"
                    autoComplete="name"
                    textContentType="name"
                    returnKeyType="next"
                    value={value ?? ''}
                    onBlur={onBlur}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      onChange(text);
                    }}
                    onSubmitEditing={() => usernameRef.current?.focus()}
                    error={errors.fullName?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="username"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    ref={usernameRef}
                    label="Username"
                    placeholder="alexnguyen"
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
                    onSubmitEditing={() => emailRef.current?.focus()}
                    error={errors.username?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    ref={emailRef}
                    label="Email"
                    placeholder="alex@example.com"
                    keyboardType="email-address"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      onChange(text);
                    }}
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    error={errors.email?.message}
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
                    placeholder="At least 6 characters"
                    secureToggle
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="next"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      onChange(text);
                    }}
                    onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                    error={errors.password?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="confirmPassword"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    ref={confirmPasswordRef}
                    label="Confirm Password"
                    placeholder="Re-enter your password"
                    secureToggle
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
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
                    error={errors.confirmPassword?.message}
                  />
                )}
              />
            </View>

            <Button
              title="Create Account"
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
              Already have an account?
            </Text>
            <Link href="/(auth)/login" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Sign in"
                hitSlop={8}
                style={styles.footerLinkButton}
              >
                <Text style={[styles.footerLink, { color: theme.accent }]}>
                  Sign in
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
    fontSize: Typography.scale.xl.fontSize,
    lineHeight: Typography.scale.xl.lineHeight,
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
