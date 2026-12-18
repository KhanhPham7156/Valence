import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, Input, PickerSheet, type PickerOption } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatCurrency } from '@/lib/money';
import type { Account, Category, CategoryType } from '@/types/domain';

import {
  transactionFormSchema,
  type TransactionFormValues,
} from '../schemas/transactionSchema';
import { getTodayIsoDate, shiftIsoDate } from '../utils/transactionFilters';

export interface TransactionFormProps {
  initialValues?: Partial<TransactionFormValues>;
  accounts: readonly Account[];
  categories: readonly Category[];
  isLoadingOptions?: boolean;
  isSubmitting?: boolean;
  submitLabel: string;
  apiError?: string | null;
  onSubmit: (values: TransactionFormValues, currencyCode?: string) => void;
  onCancel?: () => void;
}

const TYPES: readonly { value: CategoryType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'EXPENSE', label: 'Expense', icon: 'arrow-up-circle-outline' },
  { value: 'INCOME', label: 'Income', icon: 'arrow-down-circle-outline' },
];

export function TransactionForm({
  initialValues,
  accounts,
  categories,
  isLoadingOptions = false,
  isSubmitting = false,
  submitLabel,
  apiError,
  onSubmit,
  onCancel,
}: TransactionFormProps) {
  const theme = useTheme();
  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);

  const activeAccounts = useMemo(
    () => accounts.filter((acc) => acc.isActive),
    [accounts],
  );
  const selectableAccounts = activeAccounts.length > 0 ? activeAccounts : accounts;

  const defaultValues = useMemo<TransactionFormValues>(
    () => ({
      type: initialValues?.type ?? 'EXPENSE',
      amount: initialValues?.amount ?? '',
      accountId: initialValues?.accountId ?? selectableAccounts[0]?.id ?? 0,
      categoryId: initialValues?.categoryId ?? 0,
      transactionDate: initialValues?.transactionDate ?? getTodayIsoDate(),
      merchant: initialValues?.merchant ?? '',
      location: initialValues?.location ?? '',
      description: initialValues?.description ?? '',
    }),
    [initialValues, selectableAccounts],
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues,
  });

  const selectedType = useWatch({ control, name: 'type' });
  const selectedAccountId = useWatch({ control, name: 'accountId' });
  const selectedCategoryId = useWatch({ control, name: 'categoryId' });
  const currentDate = useWatch({ control, name: 'transactionDate' });

  // Auto-select first account if user hasn't picked one yet and accounts finish loading.
  useEffect(() => {
    if (selectedAccountId === 0 && selectableAccounts.length > 0) {
      setValue('accountId', selectableAccounts[0].id, { shouldValidate: false });
    }
  }, [selectableAccounts, selectedAccountId, setValue]);

  const filteredCategories = useMemo(
    () => categories.filter((cat) => cat.type === selectedType),
    [categories, selectedType],
  );

  // Clear category if the user switches transaction type to an incompatible category.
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

  const currencyLabel = selectedAccount?.currencyCode || 'VND';
  const todayIso = getTodayIsoDate();
  const yesterdayIso = shiftIsoDate(todayIso, -1);

  const handleFormSubmit = handleSubmit((values) => {
    onSubmit(values, selectedAccount?.currencyCode);
  });

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.flex}
    >
      <ScrollView
        contentContainerStyle={styles.content}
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

        {/* Type Segmented Toggle */}
        <Controller
          control={control}
          name="type"
          render={({ field: { value, onChange } }) => (
            <View
              accessibilityRole="tablist"
              accessibilityLabel="Transaction type"
              style={[
                styles.typeBar,
                { backgroundColor: theme.card, borderColor: theme.border },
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
                      styles.typeOption,
                      isSelected && { backgroundColor: activeBg },
                    ]}
                  >
                    <Ionicons
                      name={option.icon}
                      size={18}
                      color={isSelected ? theme.onPrimary : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.typeLabel,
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
                backgroundColor: theme.card,
                borderColor: errors.accountId ? theme.danger : theme.inputBorder,
              },
            ]}
          >
            <View style={styles.selectorCopy}>
              <Text
                style={[
                  styles.selectorValue,
                  { color: selectedAccount ? theme.text : theme.mutedForeground },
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
                  style={[styles.selectorSub, { color: theme.textSecondary }]}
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
                backgroundColor: theme.card,
                borderColor: errors.categoryId ? theme.danger : theme.inputBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.selectorValue,
                { color: selectedCategory ? theme.text : theme.mutedForeground },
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

        {/* Date Input with Quick Chips & Day Steppers */}
        <View style={styles.fieldGroup}>
          <Controller
            control={control}
            name="transactionDate"
            render={({ field: { value, onChange, onBlur } }) => (
              <Input
                label="Date"
                required
                placeholder="YYYY-MM-DD"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                autoCapitalize="none"
                autoCorrect={false}
                error={errors.transactionDate?.message}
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
          <View style={styles.dateActions}>
            <Pressable
              onPress={() =>
                setValue('transactionDate', shiftIsoDate(currentDate, -1), {
                  shouldValidate: true,
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Previous day"
              style={[
                styles.dateChip,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}
            >
              <Ionicons name="chevron-back" size={14} color={theme.text} />
              <Text style={[styles.dateChipText, { color: theme.text }]}>
                -1d
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                setValue('transactionDate', todayIso, { shouldValidate: true })
              }
              accessibilityRole="button"
              style={[
                styles.dateChip,
                {
                  backgroundColor:
                    currentDate === todayIso
                      ? theme.accent
                      : theme.backgroundElement,
                  borderColor:
                    currentDate === todayIso ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.dateChipText,
                  {
                    color:
                      currentDate === todayIso
                        ? theme.onAccent
                        : theme.textSecondary,
                  },
                ]}
              >
                Today
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                setValue('transactionDate', yesterdayIso, {
                  shouldValidate: true,
                })
              }
              accessibilityRole="button"
              style={[
                styles.dateChip,
                {
                  backgroundColor:
                    currentDate === yesterdayIso
                      ? theme.accent
                      : theme.backgroundElement,
                  borderColor:
                    currentDate === yesterdayIso ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.dateChipText,
                  {
                    color:
                      currentDate === yesterdayIso
                        ? theme.onAccent
                        : theme.textSecondary,
                  },
                ]}
              >
                Yesterday
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                setValue('transactionDate', shiftIsoDate(currentDate, 1), {
                  shouldValidate: true,
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Next day"
              style={[
                styles.dateChip,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.dateChipText, { color: theme.text }]}>
                +1d
              </Text>
              <Ionicons name="chevron-forward" size={14} color={theme.text} />
            </Pressable>
          </View>
        </View>

        {/* Merchant */}
        <Controller
          control={control}
          name="merchant"
          render={({ field: { value, onChange, onBlur } }) => (
            <Input
              label="Merchant"
              placeholder="e.g. Highlands Coffee, Grab, Apple"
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

        {/* Note / Description */}
        <Controller
          control={control}
          name="description"
          render={({ field: { value, onChange, onBlur } }) => (
            <Input
              label="Note"
              placeholder="Optional note or details"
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

        {/* Actions */}
        <View style={styles.actions}>
          {onCancel ? (
            <Button
              title="Cancel"
              variant="secondary"
              onPress={onCancel}
              disabled={isSubmitting}
              style={styles.actionButton}
            />
          ) : null}
          <Button
            title={submitLabel}
            variant="primary"
            loading={isSubmitting}
            onPress={() => {
              void handleFormSubmit();
            }}
            style={styles.actionButton}
          />
        </View>
      </ScrollView>

      <PickerSheet
        visible={accountPickerOpen}
        onClose={() => setAccountPickerOpen(false)}
        title="Select Account"
        options={accountOptions}
        selectedValue={selectedAccountId || null}
        onSelect={(id) =>
          setValue('accountId', id, { shouldValidate: true, shouldDirty: true })
        }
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 4,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  errorBannerText: {
    flex: 1,
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  typeBar: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  typeOption: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
  },
  typeLabel: {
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
  dateActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    marginTop: 2,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    borderRadius: Radii.full,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 4,
    gap: 2,
  },
  dateChipText: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  noteInput: {
    minHeight: 84,
    paddingTop: Spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
});
