import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Input, PickerSheet, type PickerOption } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatCurrency } from '@/lib/money';
import type {
  Account,
  Category,
  CategoryType,
  RecurringTransaction,
} from '@/types/domain';

import {
  RECURRING_FREQUENCY_LABELS,
  RECURRING_FREQUENCY_ORDER,
  recurringFormSchema,
  recurringToFormValues,
  type RecurringFormValues,
} from '../schemas/recurringSchema';

export interface RecurringFormModalProps {
  visible: boolean;
  recurring?: RecurringTransaction | null;
  accounts: readonly Account[];
  categories: readonly Category[];
  isLoadingOptions?: boolean;
  isSubmitting?: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: RecurringFormValues, currencyCode?: string) => void;
}

const TYPES: readonly {
  value: CategoryType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'EXPENSE', label: 'Expense', icon: 'arrow-up-circle-outline' },
  { value: 'INCOME', label: 'Income', icon: 'arrow-down-circle-outline' },
];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function RecurringFormModal({
  visible,
  recurring,
  accounts,
  categories,
  isLoadingOptions = false,
  isSubmitting = false,
  apiError,
  onClose,
  onSubmit,
}: RecurringFormModalProps) {
  if (!visible) {
    return null;
  }

  return (
    <RecurringFormModalContent
      key={recurring ? `edit-${recurring.id}` : 'create-recurring'}
      recurring={recurring}
      accounts={accounts}
      categories={categories}
      isLoadingOptions={isLoadingOptions}
      isSubmitting={isSubmitting}
      apiError={apiError}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

interface RecurringFormModalContentProps {
  recurring?: RecurringTransaction | null;
  accounts: readonly Account[];
  categories: readonly Category[];
  isLoadingOptions: boolean;
  isSubmitting: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: RecurringFormValues, currencyCode?: string) => void;
}

function RecurringFormModalContent({
  recurring,
  accounts,
  categories,
  isLoadingOptions,
  isSubmitting,
  apiError,
  onClose,
  onSubmit,
}: RecurringFormModalContentProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isEditing = Boolean(recurring);

  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);

  const activeAccounts = useMemo(
    () => accounts.filter((acc) => acc.isActive),
    [accounts],
  );
  const selectableAccounts = activeAccounts.length > 0 ? activeAccounts : accounts;

  const defaultValues = useMemo<RecurringFormValues>(
    () =>
      recurring
        ? recurringToFormValues(recurring)
        : {
            type: 'EXPENSE',
            accountId: selectableAccounts[0]?.id ?? 0,
            categoryId: 0,
            amount: '',
            currencyCode: selectableAccounts[0]?.currencyCode ?? '',
            frequency: 'MONTHLY',
            startDate: getTodayIso(),
            endDate: '',
            nextExecutionDate: '',
            merchant: '',
            location: '',
            description: '',
            isActive: true,
          },
    [recurring, selectableAccounts],
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RecurringFormValues>({
    resolver: zodResolver(recurringFormSchema),
    defaultValues,
  });

  const selectedType = useWatch({ control, name: 'type' });
  const selectedAccountId = useWatch({ control, name: 'accountId' });
  const selectedCategoryId = useWatch({ control, name: 'categoryId' });
  const selectedCurrencyCode = useWatch({ control, name: 'currencyCode' });
  const currentEndDate = useWatch({ control, name: 'endDate' });

  useEffect(() => {
    if (selectedAccountId === 0 && selectableAccounts.length > 0) {
      const first = selectableAccounts[0];
      setValue('accountId', first.id, { shouldValidate: false });
      if (!selectedCurrencyCode) {
        setValue('currencyCode', first.currencyCode, { shouldValidate: false });
      }
    }
  }, [selectableAccounts, selectedAccountId, selectedCurrencyCode, setValue]);

  const filteredCategories = useMemo(
    () => categories.filter((cat) => cat.type === selectedType),
    [categories, selectedType],
  );

  useEffect(() => {
    if (selectedCategoryId > 0) {
      const match = categories.find((cat) => cat.id === selectedCategoryId);
      if (match && match.type !== selectedType) {
        setValue('categoryId', 0, { shouldValidate: false });
      }
    }
  }, [categories, selectedCategoryId, selectedType, setValue]);

  const selectedAccount = accounts.find((acc) => acc.id === selectedAccountId);
  const selectedCategory = categories.find((cat) => cat.id === selectedCategoryId);

  const accountOptions = useMemo<PickerOption<number>[]>(
    () =>
      selectableAccounts.map((acc) => ({
        value: acc.id,
        label: acc.name,
        badge: acc.currencyCode,
        description: `${acc.type.replaceAll('_', ' ')} · ${formatCurrency(acc.currentBalance, acc.currencyCode)}`,
        icon: 'wallet-outline',
      })),
    [selectableAccounts],
  );

  const categoryOptions = useMemo<PickerOption<number>[]>(
    () =>
      filteredCategories.map((cat) => ({
        value: cat.id,
        label: cat.name,
        badge: cat.isDefault ? 'Default' : undefined,
        icon:
          cat.type === 'INCOME'
            ? 'arrow-down-circle-outline'
            : 'arrow-up-circle-outline',
      })),
    [filteredCategories],
  );

  const currencyLabel =
    selectedCurrencyCode?.trim().toUpperCase() ||
    selectedAccount?.currencyCode ||
    'VND';

  const submit = handleSubmit((values) => {
    onSubmit(values, selectedAccount?.currencyCode);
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
              {isEditing ? 'Edit Schedule' : 'New Recurring Schedule'}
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
                <Text style={[styles.errorBannerText, { color: theme.danger }]}>
                  {apiError}
                </Text>
              </View>
            ) : null}

            {/* Type Toggle */}
            <Controller
              control={control}
              name="type"
              render={({ field: { value, onChange } }) => (
                <View
                  accessibilityRole="tablist"
                  accessibilityLabel="Transaction type"
                  style={[
                    styles.segmentedBar,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  {TYPES.map((option) => {
                    const isSelected = value === option.value;
                    const activeBg =
                      option.value === 'INCOME' ? theme.income : theme.expense;
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => onChange(option.value)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: isSelected }}
                        style={[
                          styles.segmentedOption,
                          isSelected && { backgroundColor: activeBg },
                        ]}
                      >
                        <Ionicons
                          name={option.icon}
                          size={18}
                          color={
                            isSelected ? theme.onPrimary : theme.textSecondary
                          }
                        />
                        <Text
                          style={[
                            styles.segmentedLabel,
                            {
                              color: isSelected
                                ? theme.onPrimary
                                : theme.textSecondary,
                            },
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            />

            {/* Amount */}
            <Controller
              control={control}
              name="amount"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Amount"
                  required
                  numeric
                  placeholder="0.00"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.amount?.message}
                  rightAdornment={
                    <Text
                      style={[
                        styles.currencyBadge,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {currencyLabel}
                    </Text>
                  }
                  inputStyle={styles.amountInput}
                />
              )}
            />

            {/* Frequency */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Frequency <Text style={{ color: theme.expense }}>*</Text>
              </Text>
              <Controller
                control={control}
                name="frequency"
                render={({ field: { value, onChange } }) => (
                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Frequency"
                    style={styles.freqRow}
                  >
                    {RECURRING_FREQUENCY_ORDER.map((freq) => {
                      const isSelected = value === freq;
                      return (
                        <Pressable
                          key={freq}
                          onPress={() => onChange(freq)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: isSelected }}
                          style={[
                            styles.freqChip,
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
                          <Ionicons
                            name="repeat-outline"
                            size={16}
                            color={
                              isSelected ? theme.onAccent : theme.textSecondary
                            }
                          />
                          <Text
                            style={[
                              styles.freqChipText,
                              {
                                color: isSelected
                                  ? theme.onAccent
                                  : theme.textSecondary,
                              },
                            ]}
                          >
                            {RECURRING_FREQUENCY_LABELS[freq]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              />
            </View>

            {/* Account Picker */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Account <Text style={{ color: theme.expense }}>*</Text>
              </Text>
              <Pressable
                disabled={isLoadingOptions}
                onPress={() => setAccountPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Select account"
                style={[
                  styles.selector,
                  {
                    backgroundColor: theme.background,
                    borderColor: errors.accountId
                      ? theme.danger
                      : theme.inputBorder,
                  },
                ]}
              >
                <View style={styles.selectorCopy}>
                  <Text
                    style={[
                      styles.selectorValue,
                      {
                        color: selectedAccount
                          ? theme.text
                          : theme.mutedForeground,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {selectedAccount
                      ? selectedAccount.name
                      : isLoadingOptions
                        ? 'Loading accounts…'
                        : 'Choose an account'}
                  </Text>
                  {selectedAccount ? (
                    <Text
                      style={[
                        styles.selectorSub,
                        { color: theme.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {formatCurrency(
                        selectedAccount.currentBalance,
                        selectedAccount.currencyCode,
                      )}
                    </Text>
                  ) : null}
                </View>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={theme.mutedForeground}
                />
              </Pressable>
              {errors.accountId?.message ? (
                <Text style={[styles.errorText, { color: theme.expense }]}>
                  {errors.accountId.message}
                </Text>
              ) : null}
            </View>

            {/* Category Picker */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Category <Text style={{ color: theme.expense }}>*</Text>
              </Text>
              <Pressable
                disabled={isLoadingOptions}
                onPress={() => setCategoryPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Select category"
                style={[
                  styles.selector,
                  {
                    backgroundColor: theme.background,
                    borderColor: errors.categoryId
                      ? theme.danger
                      : theme.inputBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.selectorValue,
                    {
                      color: selectedCategory
                        ? theme.text
                        : theme.mutedForeground,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {selectedCategory
                    ? selectedCategory.name
                    : isLoadingOptions
                      ? 'Loading categories…'
                      : `Choose a ${selectedType.toLowerCase()} category`}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={theme.mutedForeground}
                />
              </Pressable>
              {errors.categoryId?.message ? (
                <Text style={[styles.errorText, { color: theme.expense }]}>
                  {errors.categoryId.message}
                </Text>
              ) : null}
            </View>

            {/* Start Date */}
            <Controller
              control={control}
              name="startDate"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Start Date"
                  placeholder="YYYY-MM-DD"
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  autoCapitalize="none"
                  autoCorrect={false}
                  helperText="Leave blank to start today"
                  error={errors.startDate?.message}
                  leftAdornment={
                    <Ionicons
                      name="calendar-outline"
                      size={18}
                      color={theme.mutedForeground}
                    />
                  }
                />
              )}
            />

            {/* End Date */}
            <Controller
              control={control}
              name="endDate"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="End Date"
                  placeholder="YYYY-MM-DD (optional)"
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  autoCapitalize="none"
                  autoCorrect={false}
                  helperText="Optional — leave blank for no end date"
                  error={errors.endDate?.message}
                  leftAdornment={
                    <Ionicons
                      name="calendar-clear-outline"
                      size={18}
                      color={theme.mutedForeground}
                    />
                  }
                  rightAdornment={
                    currentEndDate && currentEndDate.length > 0 ? (
                      <Pressable
                        onPress={() =>
                          setValue('endDate', '', { shouldValidate: true })
                        }
                        accessibilityRole="button"
                        accessibilityLabel="Clear end date"
                        hitSlop={8}
                      >
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={theme.mutedForeground}
                        />
                      </Pressable>
                    ) : undefined
                  }
                />
              )}
            />

            {/* Next Execution Date (Edit mode) */}
            {isEditing ? (
              <Controller
                control={control}
                name="nextExecutionDate"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label="Next Execution Date"
                    placeholder="YYYY-MM-DD"
                    value={value ?? ''}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    autoCapitalize="none"
                    autoCorrect={false}
                    error={errors.nextExecutionDate?.message}
                    leftAdornment={
                      <Ionicons
                        name="time-outline"
                        size={18}
                        color={theme.mutedForeground}
                      />
                    }
                  />
                )}
              />
            ) : null}

            {/* Merchant */}
            <Controller
              control={control}
              name="merchant"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Merchant"
                  placeholder="e.g. Netflix, Landlord, Salary"
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.merchant?.message}
                />
              )}
            />

            {/* Location */}
            <Controller
              control={control}
              name="location"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Location"
                  placeholder="Optional location"
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.location?.message}
                />
              )}
            />

            {/* Description */}
            <Controller
              control={control}
              name="description"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Note"
                  placeholder="Optional description or details"
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  inputStyle={styles.noteInput}
                  error={errors.description?.message}
                />
              )}
            />

            {/* Active Switch */}
            <Controller
              control={control}
              name="isActive"
              render={({ field: { value, onChange } }) => (
                <View
                  style={[
                    styles.switchRow,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.switchCopy}>
                    <Text style={[styles.switchLabel, { color: theme.text }]}>
                      Schedule Active
                    </Text>
                    <Text
                      style={[
                        styles.switchHelper,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {value
                        ? 'Runs automatically on scheduled dates'
                        : 'Paused until you resume it'}
                    </Text>
                  </View>
                  <Switch
                    value={value}
                    onValueChange={onChange}
                    accessibilityLabel="Schedule active"
                    trackColor={{
                      false: theme.border,
                      true: theme.accent,
                    }}
                    thumbColor={theme.onPrimary}
                  />
                </View>
              )}
            />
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
              title={isEditing ? 'Save Changes' : 'Create Schedule'}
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

      <PickerSheet
        visible={accountPickerOpen}
        onClose={() => setAccountPickerOpen(false)}
        title="Select Account"
        options={accountOptions}
        selectedValue={selectedAccountId || null}
        onSelect={(id) => {
          setValue('accountId', id, { shouldValidate: true, shouldDirty: true });
          const picked = accounts.find((acc) => acc.id === id);
          if (picked?.currencyCode) {
            setValue('currencyCode', picked.currencyCode, {
              shouldValidate: true,
              shouldDirty: true,
            });
          }
        }}
        searchable
        searchPlaceholder="Search accounts…"
        emptyMessage="No accounts available"
      />

      <PickerSheet
        visible={categoryPickerOpen}
        onClose={() => setCategoryPickerOpen(false)}
        title={`Select ${selectedType === 'INCOME' ? 'Income' : 'Expense'} Category`}
        options={categoryOptions}
        selectedValue={selectedCategoryId || null}
        onSelect={(id) =>
          setValue('categoryId', id, { shouldValidate: true, shouldDirty: true })
        }
        searchable
        searchPlaceholder="Search categories…"
        emptyMessage="No categories for this type"
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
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
  errorBannerText: {
    flex: 1,
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  segmentedBar: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentedOption: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
  },
  segmentedLabel: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  amountInput: {
    fontSize: Typography.scale.xl.fontSize,
    lineHeight: Typography.scale.xl.lineHeight,
    fontWeight: Typography.weights.bold,
  },
  currencyBadge: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  freqRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  freqChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
  },
  freqChipText: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  selector: {
    minHeight: 48,
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  selectorCopy: {
    flex: 1,
    gap: 2,
  },
  selectorValue: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
  },
  selectorSub: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  errorText: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  noteInput: {
    minHeight: 80,
    paddingTop: Spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.sm + 4,
    borderRadius: Radii.lg,
    borderWidth: 1,
    gap: Spacing.md,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  switchHelper: {
    fontSize: Typography.scale.xs.fontSize,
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
