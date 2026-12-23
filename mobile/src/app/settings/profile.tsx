import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PickerSheet,
  type PickerOption,
} from '@/components/ui';
import { ENV } from '@/constants/env';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { authApi } from '@/features/auth/api/authApi';
import {
  CURRENCY_OPTIONS,
  LANGUAGE_OPTIONS,
  mergeSelectOptionsWithCustom,
  profileSchema,
  TIMEZONE_OPTIONS,
  toUpdateProfileRequest,
  useDeleteAvatarMutation,
  userToProfileFormValues,
  useUpdateProfileMutation,
  useUploadAvatarMutation,
  type ProfileFormValues,
} from '@/features/settings';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { normalizeApiError } from '@/lib/api-client';
import {
  inferMimeTypeFromUri,
  resolveAvatarUrl,
  validateAvatarAsset,
} from '@/lib/avatar';
import { useAuthStore } from '@/stores/authStore';
import { normalizeLanguage, useLanguageStore } from '@/stores/languageStore';
import { toast } from '@/stores/toastStore';

type ActivePicker = 'currency' | 'language' | 'timezone' | null;

function getInitials(fullName: string | null, username: string): string {
  const source = fullName?.trim() || username.trim();
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function deriveFileName(uri: string, mimeType: string): string {
  const withoutQuery = uri.split(/[?#]/, 1)[0] ?? '';
  const segment = withoutQuery.split('/').pop()?.trim();
  if (segment && segment.includes('.')) {
    return segment;
  }
  const ext =
    mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/webp'
        ? 'webp'
        : 'jpg';
  return `avatar.${ext}`;
}

export default function EditProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const updateProfileMutation = useUpdateProfileMutation();
  const uploadAvatarMutation = useUploadAvatarMutation();
  const deleteAvatarMutation = useDeleteAvatarMutation();

  const [apiError, setApiError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [isResendingVerification, setIsResendingVerification] = useState(false);

  const formValues = useMemo(
    () =>
      user
        ? userToProfileFormValues(user)
        : {
            fullName: '',
            phoneNumber: '',
            avatarUrl: '',
            defaultCurrency: 'VND',
            language: 'en',
            timezone: 'Asia/Ho_Chi_Minh',
          },
    [user],
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: formValues,
    values: formValues,
  });

  const selectedCurrency = useWatch({ control, name: 'defaultCurrency' });
  const selectedLanguage = useWatch({ control, name: 'language' });
  const selectedTimezone = useWatch({ control, name: 'timezone' });

  const currencyOptions: PickerOption<string>[] = useMemo(
    () =>
      mergeSelectOptionsWithCustom(
        CURRENCY_OPTIONS,
        selectedCurrency || user?.defaultCurrency,
      ),
    [selectedCurrency, user?.defaultCurrency],
  );

  const languageOptions: PickerOption<string>[] = useMemo(
    () =>
      mergeSelectOptionsWithCustom(
        LANGUAGE_OPTIONS,
        selectedLanguage || user?.language,
      ),
    [selectedLanguage, user?.language],
  );

  const timezoneOptions: PickerOption<string>[] = useMemo(
    () =>
      mergeSelectOptionsWithCustom(
        TIMEZONE_OPTIONS,
        selectedTimezone || user?.timezone,
      ),
    [selectedTimezone, user?.timezone],
  );

  const handlePickAvatar = async () => {
    setAvatarError(null);

    if (Platform.OS !== 'web') {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setAvatarError(t('settings.profile.avatarPermissionDenied'));
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.length) {
      return;
    }

    const asset = result.assets[0];
    const validationError = validateAvatarAsset({
      mimeType: asset.mimeType,
      fileSize: asset.fileSize,
      uri: asset.uri,
    });

    if (validationError === 'invalidType') {
      setAvatarError(t('settings.profile.avatarInvalidType'));
      return;
    }
    if (validationError === 'tooLarge') {
      setAvatarError(t('settings.profile.avatarTooLarge'));
      return;
    }

    const mimeType =
      asset.mimeType?.trim().toLowerCase() ||
      inferMimeTypeFromUri(asset.uri) ||
      'image/jpeg';
    const fileName =
      asset.fileName?.trim() || deriveFileName(asset.uri, mimeType);

    try {
      setFailedAvatarUrl(null);
      await uploadAvatarMutation.mutateAsync({
        uri: asset.uri,
        name: fileName,
        type: mimeType,
      });
      toast.success(t('settings.profile.avatarUploadedToast'));
    } catch (error) {
      const normalized = normalizeApiError(error);
      setAvatarError(
        normalized.message || t('settings.profile.avatarUploadError'),
      );
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarError(null);
    try {
      await deleteAvatarMutation.mutateAsync();
      setFailedAvatarUrl(null);
      toast.success(t('settings.profile.avatarRemovedToast'));
    } catch (error) {
      const normalized = normalizeApiError(error);
      setAvatarError(
        normalized.message || t('settings.profile.avatarRemoveError'),
      );
    }
  };

  const handleResendVerification = async () => {
    if (!user?.email || isResendingVerification) return;
    setIsResendingVerification(true);
    try {
      const response = await authApi.resendVerification({ email: user.email });
      toast.success(
        response?.message?.trim() ||
          t('settings.profile.verificationSentToast'),
      );
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        normalized.message || t('settings.profile.verificationSendError'),
      );
    } finally {
      setIsResendingVerification(false);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null);
    try {
      const updated = await updateProfileMutation.mutateAsync(
        toUpdateProfileRequest(values),
      );
      await useLanguageStore
        .getState()
        .setLanguage(normalizeLanguage(updated.language));
      toast.success(t('settings.profile.updatedToast'));
      router.back();
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || t('settings.profile.updateError'));
    }
  });

  const resolvedAvatar = resolveAvatarUrl(user?.avatarUrl, ENV.apiBaseUrl);
  const canRenderAvatar =
    Boolean(resolvedAvatar) && failedAvatarUrl !== resolvedAvatar;
  const hasAvatar = Boolean(user?.avatarUrl?.trim());
  const isAvatarBusy =
    uploadAvatarMutation.isPending || deleteAvatarMutation.isPending;

  const findLabel = (
    options: readonly PickerOption<string>[],
    val: string | undefined,
    fallback: string,
  ): string => {
    if (!val) return fallback;
    return options.find((opt) => opt.value === val)?.label ?? val;
  };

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
          {t('settings.profile.title')}
        </Text>

        <View style={styles.headerSpacer} />
      </View>

      {!user ? (
        <View style={styles.emptyContainer}>
          <EmptyState
            icon="person-circle-outline"
            title={t('settings.profile.unavailableTitle')}
            description={t('settings.profile.unavailableDesc')}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Account Summary & Avatar Upload */}
            <Card style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <View
                  style={[
                    styles.avatarCircle,
                    {
                      backgroundColor: theme.transferSubtle,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  {canRenderAvatar && resolvedAvatar ? (
                    <Image
                      source={{ uri: resolvedAvatar }}
                      style={styles.avatarImage}
                      onError={() => setFailedAvatarUrl(resolvedAvatar)}
                      accessibilityLabel={t('settings.profile.avatarSection')}
                    />
                  ) : (
                    <Text
                      style={[styles.avatarInitials, { color: theme.accent }]}
                    >
                      {getInitials(user.fullName, user.username)}
                    </Text>
                  )}
                </View>

                <View style={styles.summaryInfo}>
                  <Text
                    style={[styles.summaryName, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    {user.fullName?.trim() || user.username}
                  </Text>
                  <Text
                    style={[
                      styles.summaryMeta,
                      { color: theme.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    @{user.username} · {user.email}
                  </Text>
                  <View style={styles.badgeRow}>
                    <Badge
                      label={
                        user.emailVerified
                          ? t('settings.profile.verified')
                          : t('settings.profile.unverified')
                      }
                      variant={user.emailVerified ? 'income' : 'warning'}
                      size="sm"
                    />
                    <Badge
                      label={user.defaultCurrency}
                      variant="muted"
                      size="sm"
                    />
                  </View>
                </View>
              </View>

              <View
                style={[styles.avatarActionsWrap, { borderTopColor: theme.border }]}
              >
                <View style={styles.avatarButtonsRow}>
                  <Button
                    title={
                      hasAvatar
                        ? t('settings.profile.changePhoto')
                        : t('settings.profile.uploadPhoto')
                    }
                    loadingTitle={t('settings.profile.uploadingPhoto')}
                    variant="secondary"
                    size="sm"
                    loading={uploadAvatarMutation.isPending}
                    disabled={isAvatarBusy}
                    leftIcon={
                      <Ionicons
                        name="camera-outline"
                        size={16}
                        color={theme.text}
                      />
                    }
                    onPress={() => {
                      void handlePickAvatar();
                    }}
                  />

                  {hasAvatar ? (
                    <Button
                      title={t('settings.profile.removePhoto')}
                      loadingTitle={t('settings.profile.removingPhoto')}
                      variant="ghost"
                      size="sm"
                      loading={deleteAvatarMutation.isPending}
                      disabled={isAvatarBusy}
                      textStyle={{ color: theme.danger }}
                      leftIcon={
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={theme.danger}
                        />
                      }
                      onPress={() => {
                        void handleRemoveAvatar();
                      }}
                    />
                  ) : null}
                </View>

                <Text
                  style={[styles.avatarHint, { color: theme.textSecondary }]}
                >
                  {t('settings.profile.avatarUploadHint', { maxMb: 2 })}
                </Text>

                {avatarError ? (
                  <Text
                    accessibilityRole="alert"
                    style={[styles.fieldError, { color: theme.danger }]}
                  >
                    {avatarError}
                  </Text>
                ) : null}
              </View>
            </Card>

            {user.emailVerified === false ? (
              <View
                accessibilityRole="alert"
                style={[
                  styles.warningBanner,
                  {
                    backgroundColor: theme.warningSubtle,
                    borderColor: theme.warning,
                  },
                ]}
              >
                <View style={styles.warningHeaderRow}>
                  <Ionicons
                    name="mail-unread-outline"
                    size={18}
                    color={theme.warning}
                  />
                  <Text
                    style={[styles.warningTitle, { color: theme.warning }]}
                  >
                    {t('settings.profile.unverifiedBannerTitle')}
                  </Text>
                </View>
                <Text
                  style={[styles.warningDesc, { color: theme.textSecondary }]}
                >
                  {t('settings.profile.unverifiedBannerDesc')}
                </Text>
                <View style={styles.warningActionRow}>
                  <Button
                    title={t('settings.profile.resendVerification')}
                    loadingTitle={t('settings.profile.resendingVerification')}
                    variant="secondary"
                    size="sm"
                    loading={isResendingVerification}
                    disabled={isResendingVerification}
                    onPress={() => {
                      void handleResendVerification();
                    }}
                  />
                </View>
              </View>
            ) : null}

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

            {/* Personal Details */}
            <Card style={styles.formCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                {t('settings.profile.personalDetails')}
              </Text>

              <Controller
                control={control}
                name="fullName"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label={t('settings.profile.fullNameLabel')}
                    placeholder={t('settings.profile.fullNamePlaceholder')}
                    autoCapitalize="words"
                    autoComplete="name"
                    value={value ?? ''}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      onChange(text);
                    }}
                    onBlur={onBlur}
                    error={errors.fullName?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="phoneNumber"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label={t('settings.profile.phoneLabel')}
                    placeholder={t('settings.profile.phonePlaceholder')}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    value={value ?? ''}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      onChange(text);
                    }}
                    onBlur={onBlur}
                    error={errors.phoneNumber?.message}
                  />
                )}
              />
            </Card>

            {/* Preferences */}
            <Card style={styles.formCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                {t('settings.profile.regionalPreferences')}
              </Text>

              <View style={styles.pickerField}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  {t('settings.profile.defaultCurrency')}
                </Text>
                <Pressable
                  onPress={() => setActivePicker('currency')}
                  accessibilityRole="button"
                  accessibilityLabel={t('settings.profile.selectCurrency')}
                  style={({ pressed }) => [
                    styles.selectorButton,
                    {
                      backgroundColor: pressed
                        ? theme.backgroundElement
                        : theme.card,
                      borderColor: errors.defaultCurrency
                        ? theme.danger
                        : theme.inputBorder,
                    },
                  ]}
                >
                  <Text style={[styles.selectorText, { color: theme.text }]}>
                    {findLabel(
                      currencyOptions,
                      selectedCurrency,
                      t('settings.profile.selectCurrency'),
                    )}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={theme.mutedForeground}
                  />
                </Pressable>
                {errors.defaultCurrency?.message ? (
                  <Text style={[styles.fieldError, { color: theme.expense }]}>
                    {errors.defaultCurrency.message}
                  </Text>
                ) : null}
              </View>

              <View style={styles.pickerField}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  {t('settings.profile.language')}
                </Text>
                <Pressable
                  onPress={() => setActivePicker('language')}
                  accessibilityRole="button"
                  accessibilityLabel={t('settings.profile.selectLanguage')}
                  style={({ pressed }) => [
                    styles.selectorButton,
                    {
                      backgroundColor: pressed
                        ? theme.backgroundElement
                        : theme.card,
                      borderColor: errors.language
                        ? theme.danger
                        : theme.inputBorder,
                    },
                  ]}
                >
                  <Text style={[styles.selectorText, { color: theme.text }]}>
                    {findLabel(
                      languageOptions,
                      selectedLanguage,
                      t('settings.profile.selectLanguage'),
                    )}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={theme.mutedForeground}
                  />
                </Pressable>
                {errors.language?.message ? (
                  <Text style={[styles.fieldError, { color: theme.expense }]}>
                    {errors.language.message}
                  </Text>
                ) : null}
              </View>

              <View style={styles.pickerField}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  {t('settings.profile.timezone')}
                </Text>
                <Pressable
                  onPress={() => setActivePicker('timezone')}
                  accessibilityRole="button"
                  accessibilityLabel={t('settings.profile.selectTimezone')}
                  style={({ pressed }) => [
                    styles.selectorButton,
                    {
                      backgroundColor: pressed
                        ? theme.backgroundElement
                        : theme.card,
                      borderColor: errors.timezone
                        ? theme.danger
                        : theme.inputBorder,
                    },
                  ]}
                >
                  <Text
                    style={[styles.selectorText, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    {findLabel(
                      timezoneOptions,
                      selectedTimezone,
                      t('settings.profile.selectTimezone'),
                    )}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={theme.mutedForeground}
                  />
                </Pressable>
                {errors.timezone?.message ? (
                  <Text style={[styles.fieldError, { color: theme.expense }]}>
                    {errors.timezone.message}
                  </Text>
                ) : null}
              </View>
            </Card>

            <View style={styles.actions}>
              <Button
                title={t('common.saveChanges')}
                loadingTitle={t('common.saving')}
                variant="primary"
                fullWidth
                loading={isSubmitting || updateProfileMutation.isPending}
                disabled={
                  !isDirty || isSubmitting || updateProfileMutation.isPending
                }
                onPress={() => {
                  void onSubmit();
                }}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      <PickerSheet
        visible={activePicker === 'currency'}
        onClose={() => setActivePicker(null)}
        title={t('settings.profile.defaultCurrency')}
        subtitle={t('settings.profile.defaultCurrencySub')}
        options={currencyOptions}
        selectedValue={selectedCurrency}
        searchable
        searchPlaceholder={t('settings.profile.searchCurrencies')}
        onSelect={(val) => {
          setValue('defaultCurrency', val, {
            shouldDirty: true,
            shouldValidate: true,
          });
        }}
      />

      <PickerSheet
        visible={activePicker === 'language'}
        onClose={() => setActivePicker(null)}
        title={t('settings.profile.language')}
        options={languageOptions}
        selectedValue={selectedLanguage}
        onSelect={(val) => {
          setValue('language', val, {
            shouldDirty: true,
            shouldValidate: true,
          });
        }}
      />

      <PickerSheet
        visible={activePicker === 'timezone'}
        onClose={() => setActivePicker(null)}
        title={t('settings.profile.timezone')}
        options={timezoneOptions}
        selectedValue={selectedTimezone}
        searchable
        searchPlaceholder={t('settings.profile.searchTimezones')}
        onSelect={(val) => {
          setValue('timezone', val, {
            shouldDirty: true,
            shouldValidate: true,
          });
        }}
      />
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.md,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  summaryCard: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: Radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 60,
    height: 60,
  },
  avatarInitials: {
    fontSize: Typography.scale.lg.fontSize,
    fontWeight: Typography.weights.bold,
  },
  summaryInfo: {
    flex: 1,
    gap: 4,
  },
  summaryName: {
    fontSize: Typography.scale.lg.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  summaryMeta: {
    fontSize: Typography.scale.xs.fontSize,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: 2,
  },
  avatarActionsWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm + 2,
    gap: Spacing.xs + 2,
  },
  avatarButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarHint: {
    fontSize: Typography.scale.xs.fontSize,
  },
  warningBanner: {
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    gap: Spacing.xs + 2,
  },
  warningHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  warningTitle: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  warningDesc: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  warningActionRow: {
    flexDirection: 'row',
    paddingTop: Spacing.xs,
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
  formCard: {
    gap: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  pickerField: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  selectorButton: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.sm + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  selectorText: {
    flex: 1,
    fontSize: Typography.scale.md.fontSize,
  },
  fieldError: {
    fontSize: Typography.scale.xs.fontSize,
  },
  actions: {
    paddingTop: Spacing.xs,
  },
});
