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
  registerSchema,
  toRegisterRequest,
  type RegisterFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useResolvedTheme, useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isApiError, normalizeApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';

export default function RegisterScreen() {
  const theme = useTheme();
  const resolvedTheme = useResolvedTheme();
  const { t } = useTranslation();
  const setThemePreference = useThemeStore((state) => state.setPreference);
  const register = useAuthStore((state) => state.register);
  const [apiError, setApiError] = useState<string | null>(null);

  const usernameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmPasswordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const toggleTheme = () => {
    void setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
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
                  {t('auth.register.title')}
                </Text>
              </View>
              <Text style={[styles.brandSubtitle, { color: theme.mutedForeground }]}>
                {t('auth.register.subtitle')}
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
                  name="fullName"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      label={t('auth.register.fullNameLabel')}
                      placeholder={t('auth.register.fullNamePlaceholder')}
                      autoCapitalize="words"
                      autoComplete="name"
                      textContentType="name"
                      returnKeyType="next"
                      leftAdornment={
                        <Ionicons
                          name="person-outline"
                          size={17}
                          color={theme.mutedForeground}
                        />
                      }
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
                      label={t('auth.register.usernameLabel')}
                      required
                      placeholder={t('auth.register.usernamePlaceholder')}
                      helperText={t('auth.register.usernameHelper')}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="username"
                      textContentType="username"
                      returnKeyType="next"
                      leftAdornment={
                        <Ionicons
                          name="at-outline"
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
                      label={t('auth.register.emailLabel')}
                      required
                      placeholder={t('auth.register.emailPlaceholder')}
                      keyboardType="email-address"
                      inputMode="email"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      textContentType="emailAddress"
                      returnKeyType="next"
                      leftAdornment={
                        <Ionicons
                          name="mail-outline"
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
                      label={t('auth.register.passwordLabel')}
                      required
                      placeholder={t('auth.register.passwordPlaceholder')}
                      secureToggle
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="next"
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
                      label={t('auth.register.confirmPasswordLabel')}
                      required
                      placeholder={t('auth.register.confirmPasswordPlaceholder')}
                      secureToggle
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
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
                      error={errors.confirmPassword?.message}
                    />
                  )}
                />
              </View>

              <Button
                title={t('auth.register.submit')}
                loadingTitle={t('auth.register.submitting')}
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
                  {t('auth.register.hasAccount')}
                </Text>
                <Link href="/(auth)/login" asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.register.signInLink')}
                    hitSlop={8}
                    style={styles.footerLinkButton}
                  >
                    <Text style={[styles.footerLink, { color: theme.transfer }]}>
                      {t('auth.register.signInLink')}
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
