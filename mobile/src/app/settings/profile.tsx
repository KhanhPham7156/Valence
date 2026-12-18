import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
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
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  CURRENCY_OPTIONS,
  LANGUAGE_OPTIONS,
  mergeSelectOptionsWithCustom,
  profileSchema,
  TIMEZONE_OPTIONS,
  toUpdateProfileRequest,
  userToProfileFormValues,
  useUpdateProfileMutation,
  type ProfileFormValues,
} from '@/features/settings';
import { useTheme } from '@/hooks/use-theme';
import { normalizeApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';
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

export default function EditProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const updateProfileMutation = useUpdateProfileMutation();

  const [apiError, setApiError] = useState<string | null>(null);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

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

  const avatarUrlValue = useWatch({ control, name: 'avatarUrl' });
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

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null);
    try {
      await updateProfileMutation.mutateAsync(toUpdateProfileRequest(values));
      toast.success('Profile updated');
      router.back();
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || 'Could not update profile.');
    }
  });

  const trimmedAvatar = avatarUrlValue?.trim() || '';
  const canRenderAvatar =
    failedAvatarUrl !== trimmedAvatar &&
    (trimmedAvatar.startsWith('https://') ||
      trimmedAvatar.startsWith('http://'));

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
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.iconButton,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>

        <Text style={[styles.title, { color: theme.text }]}>Edit Profile</Text>

        <View style={styles.headerSpacer} />
      </View>

      {!user ? (
        <View style={styles.emptyContainer}>
          <EmptyState
            icon="person-circle-outline"
            title="Profile unavailable"
            description="Sign in again to view and update your profile."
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
            {/* Account Summary */}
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
                  {canRenderAvatar ? (
                    <Image
                      source={{ uri: trimmedAvatar }}
                      style={styles.avatarImage}
                      onError={() => setFailedAvatarUrl(trimmedAvatar)}
                      accessibilityLabel="Profile avatar"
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
                        user.emailVerified ? 'Verified' : 'Email unverified'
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
            </Card>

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
                Personal Details
              </Text>

              <Controller
                control={control}
                name="fullName"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label="Full Name"
                    placeholder="Your full name"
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
                    label="Phone Number"
                    placeholder="+84 901 234 567"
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

              <Controller
                control={control}
                name="avatarUrl"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label="Avatar URL"
                    placeholder="https://example.com/avatar.png"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    helperText="Optional image URL starting with http:// or https://."
                    value={value ?? ''}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      onChange(text);
                    }}
                    onBlur={onBlur}
                    error={errors.avatarUrl?.message}
                  />
                )}
              />
            </Card>

            {/* Preferences */}
            <Card style={styles.formCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Regional Preferences
              </Text>

              <View style={styles.pickerField}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Default Currency
                </Text>
                <Pressable
                  onPress={() => setActivePicker('currency')}
                  accessibilityRole="button"
                  accessibilityLabel="Select default currency"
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
                    {findLabel(currencyOptions, selectedCurrency, 'Select currency')}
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
                  Language
                </Text>
                <Pressable
                  onPress={() => setActivePicker('language')}
                  accessibilityRole="button"
                  accessibilityLabel="Select language"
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
                    {findLabel(languageOptions, selectedLanguage, 'Select language')}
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
                  Timezone
                </Text>
                <Pressable
                  onPress={() => setActivePicker('timezone')}
                  accessibilityRole="button"
                  accessibilityLabel="Select timezone"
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
                    {findLabel(timezoneOptions, selectedTimezone, 'Select timezone')}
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
                title="Save Changes"
                loadingTitle="Saving..."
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
        title="Default Currency"
        subtitle="Used for new accounts and analytics display"
        options={currencyOptions}
        selectedValue={selectedCurrency}
        searchable
        searchPlaceholder="Search currencies..."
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
        title="Language"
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
        title="Timezone"
        options={timezoneOptions}
        selectedValue={selectedTimezone}
        searchable
        searchPlaceholder="Search timezones..."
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
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: Radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 56,
    height: 56,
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
