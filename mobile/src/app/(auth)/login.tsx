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

import { Button, Card, Input, ValenceLogo } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  loginSchema,
  type LoginFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useResolvedTheme, useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isApiError, normalizeApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';

export default function LoginScreen() {
  const theme = useTheme();
  const resolvedTheme = useResolvedTheme();
  const { t } = useTranslation();
  const setThemePreference = useThemeStore((state) => state.setPreference);
  const login = useAuthStore((state) => state.login);
  const [apiError, setApiError] = useState<string | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const toggleTheme = () => {
    void setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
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
      <View style={styles.topBar}>
        <Pressable
          onPress={toggleTheme}
          accessibilityRole="button"
          accessibilityLabel={
            resolvedTheme === 'dark'
              ? t('auth.switchToLight')
              : t('auth.switchToDark')
          }
          style={({ pressed }) => [
            styles.themeToggle,
            pressed && { backgroundColor: theme.muted },
          ]}
        >
          <Ionicons
            name={resolvedTheme === 'dark' ? 'sunny-outline' : 'moon-outline'}
            size={20}
            color={theme.mutedForeground}
          />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <View style={styles.brandRow}>
                <ValenceLogo size={36} />
                <Text style={[styles.brandTitle, { color: theme.text }]}>
                  {t('auth.login.title')}
                </Text>
              </View>
              <Text style={[styles.brandSubtitle, { color: theme.mutedForeground }]}>
                {t('auth.login.subtitle')}
              </Text>
            </View>

            <Card elevated padding="lg" style={styles.card}>
              {apiError ? (
                <View
                  accessibilityRole="alert"
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: theme.expenseSubtle,
                      borderColor: theme.expense,
                    },
                  ]}
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={18}
                    color={theme.expense}
                  />
                  <Text style={[styles.errorText, { color: theme.expense }]}>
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
                      label={t('auth.login.identifierLabel')}
                      required
                      placeholder={t('auth.login.identifierPlaceholder')}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="username"
                      textContentType="username"
                      returnKeyType="next"
                      leftAdornment={
                        <Ionicons
                          name="person-outline"
                          size={17}
                          color={theme.mutedForeground}
                        />
                      }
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
                      label={t('auth.login.passwordLabel')}
                      required
                      placeholder={t('auth.login.passwordPlaceholder')}
                      secureToggle
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="password"
                      textContentType="password"
                      returnKeyType="done"
                      leftAdornment={
                        <Ionicons
                          name="lock-closed-outline"
                          size={17}
                          color={theme.mutedForeground}
                        />
                      }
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

              <View style={styles.auxLinksRow}>
                <Link href="/(auth)/forgot-password" asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.login.forgotPasswordLink')}
                    hitSlop={8}
                    style={styles.auxLinkButton}
                  >
                    <Text style={[styles.auxLinkText, { color: theme.transfer }]}>
                      {t('auth.login.forgotPasswordLink')}
                    </Text>
                  </Pressable>
                </Link>

                <Link href="/(auth)/verify-email" asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.login.verifyEmailLink')}
                    hitSlop={8}
                    style={styles.auxLinkButton}
                  >
                    <Text
                      style={[
                        styles.auxLinkText,
                        { color: theme.mutedForeground },
                      ]}
                    >
                      {t('auth.login.verifyEmailLink')}
                    </Text>
                  </Pressable>
                </Link>
              </View>

              <Button
                title={t('auth.login.submit')}
                loadingTitle={t('auth.login.submitting')}
                variant="primary"
                fullWidth
                loading={isSubmitting}
                onPress={() => {
                  void onSubmit();
                }}
                style={styles.submitButton}
              />

              <View style={styles.footer}>
                <Text style={[styles.footerText, { color: theme.mutedForeground }]}>
                  {t('auth.login.noAccount')}
                </Text>
                <Link href="/(auth)/register" asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.login.createAccountLink')}
                    hitSlop={8}
                    style={styles.footerLinkButton}
                  >
                    <Text style={[styles.footerLink, { color: theme.transfer }]}>
                      {t('auth.login.createAccountLink')}
                    </Text>
                  </Pressable>
                </Link>
              </View>
            </Card>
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
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xs,
  },
  themeToggle: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  container: {
    width: '100%',
    maxWidth: 448,
    gap: Spacing.lg,
  },
  header: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  brandTitle: {
    fontSize: Typography.scale.xl.fontSize,
    lineHeight: Typography.scale.xl.lineHeight,
    fontWeight: Typography.weights.semibold,
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    textAlign: 'center',
  },
  card: {
    gap: Spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radii.md,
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
  auxLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  auxLinkButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  auxLinkText: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  submitButton: {
    marginTop: Spacing.xs,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  footerText: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
  },
  footerLinkButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  footerLink: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
});
