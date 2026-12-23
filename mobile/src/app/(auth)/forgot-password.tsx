import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Input, ValenceLogo } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { authApi } from '@/features/auth/api/authApi';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useResolvedTheme, useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isApiError, normalizeApiError } from '@/lib/api-client';
import { useThemeStore } from '@/stores/themeStore';

export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const resolvedTheme = useResolvedTheme();
  const { t } = useTranslation();
  const setThemePreference = useThemeStore((state) => state.setPreference);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const toggleTheme = () => {
    void setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      email: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null);
    setSuccessMessage(null);
    try {
      const response = await authApi.forgotPassword({ email: values.email });
      setSuccessMessage(
        response?.message?.trim() || t('auth.forgotPassword.successFallback'),
      );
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
                  {t('auth.forgotPassword.title')}
                </Text>
              </View>
              <Text style={[styles.brandSubtitle, { color: theme.mutedForeground }]}>
                {t('auth.forgotPassword.subtitle')}
              </Text>
            </View>

            <Card elevated padding="lg" style={styles.card}>
              {apiError ? (
                <View
                  accessibilityRole="alert"
                  style={[
                    styles.banner,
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
                  <Text style={[styles.bannerText, { color: theme.expense }]}>
                    {apiError}
                  </Text>
                </View>
              ) : null}

              {successMessage ? (
                <View
                  accessibilityRole="alert"
                  style={[
                    styles.banner,
                    {
                      backgroundColor: theme.incomeSubtle,
                      borderColor: theme.income,
                    },
                  ]}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={theme.income}
                  />
                  <Text style={[styles.bannerText, { color: theme.income }]}>
                    {successMessage}
                  </Text>
                </View>
              ) : null}

              <View style={styles.fields}>
                <Controller
                  control={control}
                  name="email"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      label={t('auth.forgotPassword.emailLabel')}
                      required
                      placeholder={t('auth.forgotPassword.emailPlaceholder')}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      textContentType="emailAddress"
                      returnKeyType="done"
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
                      onSubmitEditing={() => {
                        void onSubmit();
                      }}
                      error={errors.email?.message}
                    />
                  )}
                />
              </View>

              <Button
                title={t('auth.forgotPassword.submit')}
                loadingTitle={t('auth.forgotPassword.submitting')}
                variant="primary"
                fullWidth
                loading={isSubmitting}
                onPress={() => {
                  void onSubmit();
                }}
                style={styles.submitButton}
              />

              <View style={styles.linksGroup}>
                <Link href="/(auth)/reset-password" asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.forgotPassword.haveTokenLink')}
                    hitSlop={8}
                    style={styles.linkButton}
                  >
                    <Text style={[styles.linkText, { color: theme.transfer }]}>
                      {t('auth.forgotPassword.haveTokenLink')}
                    </Text>
                  </Pressable>
                </Link>

                <Link href="/(auth)/login" asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.forgotPassword.backToLogin')}
                    hitSlop={8}
                    style={styles.linkButton}
                  >
                    <Text
                      style={[
                        styles.secondaryLinkText,
                        { color: theme.mutedForeground },
                      ]}
                    >
                      {t('auth.forgotPassword.backToLogin')}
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
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  bannerText: {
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
  linksGroup: {
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  linkButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  linkText: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    fontWeight: Typography.weights.semibold,
    textAlign: 'center',
  },
  secondaryLinkText: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.medium,
    textAlign: 'center',
  },
});
