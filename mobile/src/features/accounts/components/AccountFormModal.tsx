import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Input } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { BankAccountMappingResponse } from '@/features/bank-sync';
import { useTheme } from '@/hooks/use-theme';
import type { Account, AccountType } from '@/types/domain';

import {
  ACCOUNT_TYPE_LABELS,
  ACCOUNT_TYPE_ORDER,
  accountFormSchema,
  accountToFormValues,
  type AccountFormValues,
} from '../schemas/accountSchema';
import {
  DEFAULT_INLINE_SEPAY_VALUES,
  InlineSepayLinkFields,
  type InlineSepayValues,
} from './InlineSepayLinkFields';

export interface AccountFormModalProps {
  visible: boolean;
  account?: Account | null;
  existingMapping?: BankAccountMappingResponse | null;
  defaultCurrency?: string;
  isSubmitting?: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: AccountFormValues, sepay: InlineSepayValues) => void;
}

const COLOR_SWATCHES = [
  '#2563EB',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#64748B',
] as const;

const CURRENCY_PRESETS = ['VND', 'USD', 'EUR', 'GBP', 'JPY'] as const;

export function AccountFormModal({
  visible,
  account,
  existingMapping,
  defaultCurrency = 'VND',
  isSubmitting = false,
  apiError,
  onClose,
  onSubmit,
}: AccountFormModalProps) {
  if (!visible) {
    return null;
  }

  return (
    <AccountFormModalContent
      key={
        account
          ? `edit-${account.id}-${existingMapping?.id ?? 'none'}`
          : 'create-account'
      }
      account={account}
      existingMapping={existingMapping}
      defaultCurrency={defaultCurrency}
      isSubmitting={isSubmitting}
      apiError={apiError}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

interface AccountFormModalContentProps {
  account?: Account | null;
  existingMapping?: BankAccountMappingResponse | null;
  defaultCurrency: string;
  isSubmitting: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: AccountFormValues, sepay: InlineSepayValues) => void;
}

function AccountFormModalContent({
  account,
  existingMapping,
  defaultCurrency,
  isSubmitting,
  apiError,
  onClose,
  onSubmit,
}: AccountFormModalContentProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isEditing = Boolean(account);

  const initialSepay = useMemo<InlineSepayValues>(
    () =>
      existingMapping
        ? {
            enabled: true,
            gateway: existingMapping.gateway ?? '',
            accountNumber: existingMapping.accountNumber,
            subAccount: existingMapping.subAccount ?? '',
            autoSyncEnabled: existingMapping.autoSyncEnabled,
            sepayBankAccountId: existingMapping.sepayBankAccountId ?? '',
          }
        : DEFAULT_INLINE_SEPAY_VALUES,
    [existingMapping],
  );

  const [sepayValues, setSepayValues] = useState<InlineSepayValues>(initialSepay);
  const [sepayError, setSepayError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<AccountFormValues>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: account
      ? accountToFormValues(account)
      : {
          name: '',
          type: 'BANK' as AccountType,
          currencyCode: defaultCurrency,
          initialBalance: '0',
          color: COLOR_SWATCHES[0],
        },
  });

  const selectedType = useWatch({ control, name: 'type' });
  const selectedColor = useWatch({ control, name: 'color' });
  const selectedCurrency = useWatch({ control, name: 'currencyCode' });
  const isBankType = selectedType === 'BANK';

  const submit = handleSubmit((values) => {
    if (
      values.type === 'BANK' &&
      sepayValues.enabled &&
      !sepayValues.accountNumber.trim()
    ) {
      setSepayError('Bank account number is required when linking SePay.');
      return;
    }
    setSepayError(null);
    onSubmit(values, sepayValues);
  });

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.root}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close modal"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.backdrop }]}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              paddingBottom: Math.max(insets.bottom, Spacing.md),
            },
          ]}
        >
          <View style={styles.handleRow}>
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
          </View>

          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Text style={[styles.title, { color: theme.text }]}>
              {isEditing ? 'Edit Account' : 'New Account'}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={({ pressed }) => [
                styles.closeButton,
                pressed && { backgroundColor: theme.backgroundElement },
              ]}
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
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

            <Controller
              control={control}
              name="name"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Account Name"
                  required
                  placeholder="e.g. Vietcombank, Cash Wallet"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.name?.message}
                />
              )}
            />

            {/* Account Type */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Account Type <Text style={{ color: theme.expense }}>*</Text>
              </Text>
              <Controller
                control={control}
                name="type"
                render={({ field: { value, onChange } }) => (
                  <View style={styles.typeGrid}>
                    {ACCOUNT_TYPE_ORDER.map((typeOption) => {
                      const isSelected = value === typeOption;
                      return (
                        <Pressable
                          key={typeOption}
                          onPress={() => onChange(typeOption)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: isSelected }}
                          style={[
                            styles.typeChip,
                            {
                              backgroundColor: isSelected
                                ? theme.accent
                                : theme.backgroundElement,
                              borderColor: isSelected
                                ? theme.accent
                                : theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.typeChipText,
                              {
                                color: isSelected
                                  ? theme.onAccent
                                  : theme.textSecondary,
                              },
                            ]}
                          >
                            {ACCOUNT_TYPE_LABELS[typeOption]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              />
            </View>

            {/* Initial Balance (create only) */}
            {!isEditing ? (
              <Controller
                control={control}
                name="initialBalance"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label="Initial Balance"
                    required
                    numeric
                    placeholder="0"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.initialBalance?.message}
                  />
                )}
              />
            ) : null}

            {/* Currency Code */}
            <View style={styles.section}>
              <Controller
                control={control}
                name="currencyCode"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label="Currency Code"
                    placeholder="VND"
                    autoCapitalize="characters"
                    maxLength={3}
                    value={value ?? ''}
                    onChangeText={(text) => onChange(text.toUpperCase())}
                    onBlur={onBlur}
                    error={errors.currencyCode?.message}
                  />
                )}
              />
              <View style={styles.presetRow}>
                {CURRENCY_PRESETS.map((code) => {
                  const isSelected =
                    (selectedCurrency ?? '').toUpperCase() === code;
                  return (
                    <Pressable
                      key={code}
                      onPress={() =>
                        setValue('currencyCode', code, { shouldValidate: true })
                      }
                      accessibilityRole="button"
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: isSelected
                            ? theme.accent
                            : theme.backgroundElement,
                          borderColor: isSelected ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          {
                            color: isSelected
                              ? theme.onAccent
                              : theme.textSecondary,
                          },
                        ]}
                      >
                        {code}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Color Swatches */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Accent Color
              </Text>
              <View style={styles.swatchRow}>
                {COLOR_SWATCHES.map((hex) => {
                  const isSelected = selectedColor === hex;
                  return (
                    <Pressable
                      key={hex}
                      onPress={() => setValue('color', hex)}
                      accessibilityRole="radio"
                      accessibilityLabel={`Color ${hex}`}
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: hex,
                          borderColor: isSelected ? theme.text : 'transparent',
                        },
                      ]}
                    >
                      {isSelected ? (
                        <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {isBankType ? (
              <InlineSepayLinkFields
                value={sepayValues}
                onChange={(next) => {
                  setSepayValues(next);
                  if (sepayError && next.accountNumber.trim()) {
                    setSepayError(null);
                  }
                }}
                accountNumberError={sepayError}
                disabled={isSubmitting}
                isAlreadyLinked={Boolean(existingMapping)}
              />
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Button
              title="Cancel"
              variant="secondary"
              onPress={onClose}
              disabled={isSubmitting}
              style={styles.footerButton}
            />
            <Button
              title={isEditing ? 'Save Changes' : 'Create Account'}
              variant="primary"
              loading={isSubmitting}
              onPress={() => {
                void submit();
              }}
              style={styles.footerButton}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: Radii.full,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: Typography.scale.lg.fontSize,
    lineHeight: Typography.scale.lg.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 2,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: Typography.scale.sm.fontSize,
  },
  section: {
    gap: Spacing.xs + 2,
  },
  sectionLabel: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.medium,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  typeChip: {
    width: '48%',
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  typeChipText: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  presetChip: {
    minHeight: 36,
    borderRadius: Radii.full,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipText: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: Radii.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm + 4,
    borderTopWidth: 1,
  },
  footerButton: {
    flex: 1,
  },
});
