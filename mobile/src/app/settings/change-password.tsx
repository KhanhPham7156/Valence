import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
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
  changePasswordSchema,
  toChangePasswordRequest,
  useChangePasswordMutation,
  type ChangePasswordFormValues,
} from '@/features/settings';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { normalizeApiError } from '@/lib/api-client';
import { toast } from '@/stores/toastStore';

export default function ChangePasswordScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const changePasswordMutation = useChangePasswordMutation();

  const [apiError, setApiError] = useState<string | null>(null);
  const newPasswordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmPasswordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null);
    try {
      await changePasswordMutation.mutateAsync(
        toChangePasswordRequest(values),
      );
      reset();
      toast.success(t('settings.password.updatedToast'));
      router.back();
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.status === 401) {
        setApiError(t('settings.password.incorrectCurrent'));
      } else {
        setApiError(normalized.message || t('settings.password.updateError'));
      }
    }
  });

  const isPending = isSubmitting || changePasswordMutation.isPending;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>

        <Text style={[styles.title, { color: theme.text }]}>
          {t('settings.password.title')}
        </Text>

        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.card}>
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.shieldIcon,
                  { backgroundColor: theme.transferSubtle },
                ]}
              >
                <Ionicons
                  name="key-outline"
                  size={20}
                  color={theme.accent}
                />
              </View>
              <View style={styles.cardHeaderText}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  {t('settings.password.cardTitle')}
                </Text>
                <Text
                  style={[styles.cardSubtitle, { color: theme.textSecondary }]}
                >
                  {t('settings.password.cardSubtitle')}
                </Text>
              </View>
            </View>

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
                <Ionicons name="alert-circle" size={18} color={theme.danger} />
                <Text style={[styles.errorText, { color: theme.danger }]}>
                  {apiError}
                </Text>
              </View>
            ) : null}

            <View style={styles.fields}>
              <Controller
                control={control}
                name="currentPassword"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label={t('settings.password.currentLabel')}
                    required
                    placeholder={t('settings.password.currentPlaceholder')}
                    secureToggle
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    textContentType="password"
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
                    onSubmitEditing={() => newPasswordRef.current?.focus()}
                    error={errors.currentPassword?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="newPassword"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    ref={newPasswordRef}
                    label={t('settings.password.newLabel')}
                    required
                    placeholder={t('settings.password.newPlaceholder')}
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
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    ref={confirmPasswordRef}
                    label={t('settings.password.confirmLabel')}
                    required
                    placeholder={t('settings.password.confirmPlaceholder')}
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
              title={t('settings.password.submit')}
              loadingTitle={t('settings.password.submitting')}
              variant="primary"
              fullWidth
              loading={isPending}
              onPress={() => {
                void onSubmit();
              }}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    borderBottomWidth: 1,
  },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: Typography.scale.lg.fontSize,
    lineHeight: Typography.scale.lg.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  headerSpacer: {
    width: 44,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  card: {
    gap: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
  },
  shieldIcon: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderText: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  cardSubtitle: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 4,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: Typography.scale.sm.fontSize,
  },
  fields: {
    gap: Spacing.md,
  },
});
