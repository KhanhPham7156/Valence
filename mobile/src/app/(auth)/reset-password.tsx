import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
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
import { authApi } from '@/features/auth/api/authApi';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useResolvedTheme, useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isApiError, normalizeApiError } from '@/lib/api-client';
import { useThemeStore } from '@/stores/themeStore';
import { useToastStore } from '@/stores/toastStore';

export default function ResetPasswordScreen() {
  const theme = useTheme();
  const resolvedTheme = useResolvedTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ token?: string }>();
  const initialToken = typeof params.token === 'string' ? params.token : '';

  const setThemePreference = useThemeStore((state) => state.setPreference);
  const showToast = useToastStore((state) => state.show);
  const [apiError, setApiError] = useState<string | null>(null);

  const newPasswordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmPasswordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const toggleTheme = () => {
    void setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      token: initialToken,
      newPassword: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    if (initialToken) {
      setValue('token', initialToken);
    }
  }, [initialToken, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null);
    try {
      const response = await authApi.resetPassword({
        token: values.token,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      showToast({
        title: response?.message?.trim() || t('auth.resetPassword.successToast'),
        variant: 'success',
      });
      router.replace('/(auth)/login');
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
                  {t('auth.resetPassword.title')}
                </Text>
              </View>
              <Text style={[styles.brandSubtitle, { color: theme.mutedForeground }]}>
                {t('auth.resetPassword.subtitle')}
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
                  name="token"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      label={t('auth.resetPassword.tokenLabel')}
                      required
                      placeholder={t('auth.resetPassword.tokenPlaceholder')}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="next"
                      leftAdornment={
                        <Ionicons
                          name="key-outline"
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
                      onSubmitEditing={() => newPasswordRef.current?.focus()}
                      error={errors.token?.message}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="newPassword"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      ref={newPasswordRef}
                      label={t('auth.resetPassword.newPasswordLabel')}
                      required
                      placeholder={t('auth.resetPassword.newPasswordPlaceholder')}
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
                      error={errors.newPassword?.message}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="confirmPassword"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      ref={confirmPasswordRef}
                      label={t('auth.resetPassword.confirmPasswordLabel')}
                      required
                      placeholder={t(
                        'auth.resetPassword.confirmPasswordPlaceholder',
                      )}
                      secureToggle
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="done"
                      leftAdornment={
                        <Ionicons
                          name="shield-checkmark-outline"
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
                title={t('auth.resetPassword.submit')}
                loadingTitle={t('auth.resetPassword.submitting')}
                variant="primary"
                fullWidth
                loading={isSubmitting}
                onPress={() => {
                  void onSubmit();
                }}
                style={styles.submitButton}
              />

              <View style={styles.footer}>
                <Link href="/(auth)/login" asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.resetPassword.backToLogin')}
                    hitSlop={8}
                    style={styles.footerLinkButton}
                  >
                    <Text style={[styles.footerLink, { color: theme.transfer }]}>
                      {t('auth.resetPassword.backToLogin')}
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
    marginTop: Spacing.xs,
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
