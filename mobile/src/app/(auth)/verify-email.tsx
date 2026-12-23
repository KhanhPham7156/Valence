import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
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
  resendVerificationSchema,
  verifyEmailSchema,
  type ResendVerificationFormValues,
  type VerifyEmailFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useResolvedTheme, useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isApiError, normalizeApiError } from '@/lib/api-client';
import { useThemeStore } from '@/stores/themeStore';

type VerifyStatus = 'idle' | 'verifying' | 'success' | 'error';

export default function VerifyEmailScreen() {
  const theme = useTheme();
  const resolvedTheme = useResolvedTheme();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ token?: string }>();
  const initialToken = typeof params.token === 'string' ? params.token.trim() : '';

  const setThemePreference = useThemeStore((state) => state.setPreference);

  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>(
    initialToken ? 'verifying' : 'idle',
  );
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  const autoVerifiedTokenRef = useRef<string | null>(null);

  const toggleTheme = () => {
    void setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const verifyForm = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(verifyEmailSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      token: initialToken,
    },
  });

  const resendForm = useForm<ResendVerificationFormValues>({
    resolver: zodResolver(resendVerificationSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      email: '',
    },
  });

  useEffect(() => {
    if (!initialToken || autoVerifiedTokenRef.current === initialToken) {
      return;
    }
    autoVerifiedTokenRef.current = initialToken;
    verifyForm.setValue('token', initialToken);

    let cancelled = false;
    setVerifyStatus('verifying');
    setVerifyMessage(null);

    void authApi
      .verifyEmail({ token: initialToken })
      .then((response) => {
        if (cancelled) return;
        setVerifyStatus('success');
        setVerifyMessage(
          response?.message?.trim() || t('auth.verifyEmail.verifiedFallback'),
        );
      })
      .catch((error) => {
        if (cancelled) return;
        const normalized = isApiError(error) ? error : normalizeApiError(error);
        setVerifyStatus('error');
        setVerifyMessage(normalized.message);
      });

    return () => {
      cancelled = true;
    };
  }, [initialToken, t, verifyForm]);

  const onVerifySubmit = verifyForm.handleSubmit(async (values) => {
    setVerifyStatus('verifying');
    setVerifyMessage(null);
    try {
      const response = await authApi.verifyEmail({ token: values.token });
      setVerifyStatus('success');
      setVerifyMessage(
        response?.message?.trim() || t('auth.verifyEmail.verifiedFallback'),
      );
    } catch (error) {
      const normalized = isApiError(error) ? error : normalizeApiError(error);
      setVerifyStatus('error');
      setVerifyMessage(normalized.message);
    }
  });

  const onResendSubmit = resendForm.handleSubmit(async (values) => {
    setResendError(null);
    setResendSuccess(null);
    try {
      const response = await authApi.resendVerification({ email: values.email });
      setResendSuccess(
        response?.message?.trim() || t('auth.verifyEmail.resendSuccessFallback'),
      );
    } catch (error) {
      const normalized = isApiError(error) ? error : normalizeApiError(error);
      setResendError(normalized.message);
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
                  {t('auth.verifyEmail.title')}
                </Text>
              </View>
              <Text style={[styles.brandSubtitle, { color: theme.mutedForeground }]}>
                {t('auth.verifyEmail.subtitle')}
              </Text>
            </View>

            <Card elevated padding="lg" style={styles.card}>
              {verifyStatus === 'verifying' ? (
                <View
                  style={[
                    styles.banner,
                    {
                      backgroundColor: theme.transferSubtle,
                      borderColor: theme.transfer,
                    },
                  ]}
                >
                  <ActivityIndicator size="small" color={theme.transfer} />
                  <Text style={[styles.bannerText, { color: theme.transfer }]}>
                    {t('auth.verifyEmail.verifying')}
                  </Text>
                </View>
              ) : null}

              {verifyStatus === 'success' && verifyMessage ? (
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
                    {verifyMessage}
                  </Text>
                </View>
              ) : null}

              {verifyStatus === 'error' && verifyMessage ? (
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
                    {verifyMessage}
                  </Text>
                </View>
              ) : null}

              <Controller
                control={verifyForm.control}
                name="token"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t('auth.verifyEmail.tokenLabel')}
                    required
                    placeholder={t('auth.verifyEmail.tokenPlaceholder')}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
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
                      if (verifyStatus === 'error') {
                        setVerifyStatus('idle');
                        setVerifyMessage(null);
                      }
                      onChange(text);
                    }}
                    onSubmitEditing={() => {
                      void onVerifySubmit();
                    }}
                    error={verifyForm.formState.errors.token?.message}
                  />
                )}
              />

              <Button
                title={t('auth.verifyEmail.verifySubmit')}
                loadingTitle={t('auth.verifyEmail.verifyingSubmit')}
                variant="primary"
                fullWidth
                loading={
                  verifyForm.formState.isSubmitting ||
                  verifyStatus === 'verifying'
                }
                onPress={() => {
                  void onVerifySubmit();
                }}
              />

              <View
                style={[styles.divider, { borderTopColor: theme.border }]}
              />

              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {t('auth.verifyEmail.resendTitle')}
                </Text>
                <Text
                  style={[
                    styles.sectionSubtitle,
                    { color: theme.mutedForeground },
                  ]}
                >
                  {t('auth.verifyEmail.resendSubtitle')}
                </Text>
              </View>

              {resendError ? (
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
                    {resendError}
                  </Text>
                </View>
              ) : null}

              {resendSuccess ? (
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
                    {resendSuccess}
                  </Text>
                </View>
              ) : null}

              <Controller
                control={resendForm.control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t('auth.verifyEmail.emailLabel')}
                    required
                    placeholder={t('auth.verifyEmail.emailPlaceholder')}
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
                      if (resendError) setResendError(null);
                      onChange(text);
                    }}
                    onSubmitEditing={() => {
                      void onResendSubmit();
                    }}
                    error={resendForm.formState.errors.email?.message}
                  />
                )}
              />

              <Button
                title={t('auth.verifyEmail.resendSubmit')}
                loadingTitle={t('auth.verifyEmail.resendingSubmit')}
                variant="secondary"
                fullWidth
                loading={resendForm.formState.isSubmitting}
                onPress={() => {
                  void onResendSubmit();
                }}
              />

              <View style={styles.footer}>
                <Link href="/(auth)/login" asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('auth.verifyEmail.backToLogin')}
                    hitSlop={8}
                    style={styles.footerLinkButton}
                  >
                    <Text style={[styles.footerLink, { color: theme.transfer }]}>
                      {t('auth.verifyEmail.backToLogin')}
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
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginVertical: Spacing.xs,
  },
  sectionHeader: {
    gap: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  sectionSubtitle: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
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
