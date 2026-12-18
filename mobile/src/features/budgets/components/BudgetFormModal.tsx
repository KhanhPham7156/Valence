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
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Input,
  PickerSheet,
  type PickerOption,
} from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Budget, BudgetPeriod, Category } from '@/types/domain';

import {
  BUDGET_PERIOD_LABELS,
  BUDGET_PERIOD_ORDER,
  budgetFormSchema,
  budgetToFormValues,
  flattenExpenseCategories,
  type BudgetFormValues,
} from '../schemas/budgetSchema';

export interface BudgetFormModalProps {
  visible: boolean;
  budget?: Budget | null;
  categories: readonly Category[];
  defaultCurrency?: string;
  isSubmitting?: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: BudgetFormValues) => void;
}

const ALL_EXPENSES_SENTINEL = 0;
const CURRENCY_PRESETS = ['VND', 'USD', 'EUR'] as const;

export function BudgetFormModal({
  visible,
  budget,
  categories,
  defaultCurrency = 'VND',
  isSubmitting = false,
  apiError,
  onClose,
  onSubmit,
}: BudgetFormModalProps) {
  if (!visible) {
    return null;
  }

  return (
    <BudgetFormModalContent
      key={budget ? `edit-${budget.id}` : 'create-budget'}
      budget={budget}
      categories={categories}
      defaultCurrency={defaultCurrency}
      isSubmitting={isSubmitting}
      apiError={apiError}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

interface BudgetFormModalContentProps {
  budget?: Budget | null;
  categories: readonly Category[];
  defaultCurrency: string;
  isSubmitting: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: BudgetFormValues) => void;
}

function BudgetFormModalContent({
  budget,
  categories,
  defaultCurrency,
  isSubmitting,
  apiError,
  onClose,
  onSubmit,
}: BudgetFormModalContentProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isEditing = Boolean(budget);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);

  const expenseCategories = useMemo(
    () => flattenExpenseCategories(categories),
    [categories],
  );

  const categoryOptions = useMemo<PickerOption<number>[]>(
    () => [
      {
        value: ALL_EXPENSES_SENTINEL,
        label: 'All Expense Categories',
        description: 'Track overall expense spending across all categories',
        icon: 'apps-outline',
      },
      ...expenseCategories.map((cat) => ({
        value: cat.id,
        label: cat.label,
        icon: 'pricetag-outline' as const,
      })),
    ],
    [expenseCategories],
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues: budget
      ? budgetToFormValues(budget)
      : {
          name: '',
          limitAmount: '',
          period: 'MONTHLY' as BudgetPeriod,
          categoryId: null,
          currencyCode: defaultCurrency,
          startDate: '',
          endDate: '',
          isActive: true,
        },
  });

  const selectedCategoryId = useWatch({ control, name: 'categoryId' });
  const selectedCurrency = useWatch({ control, name: 'currencyCode' });

  const selectedCategoryLabel = useMemo(() => {
    if (selectedCategoryId === null) {
      return 'All Expense Categories';
    }
    const found = expenseCategories.find(
      (cat) => cat.id === selectedCategoryId,
    );
    return found?.label ?? budget?.categoryName ?? `Category #${selectedCategoryId}`;
  }, [budget?.categoryName, expenseCategories, selectedCategoryId]);

  const submit = handleSubmit((values) => {
    onSubmit(values);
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
              {isEditing ? 'Edit Budget' : 'New Budget'}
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
                  label="Budget Name"
                  required
                  placeholder="e.g. Monthly Groceries"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.name?.message}
                />
              )}
            />

            {/* Expense Category Picker */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Expense Category
              </Text>
              <Pressable
                onPress={() => setCategoryPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Select expense category"
                style={({ pressed }) => [
                  styles.pickerField,
                  {
                    backgroundColor: theme.card,
                    borderColor: errors.categoryId
                      ? theme.danger
                      : theme.inputBorder,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={
                    selectedCategoryId === null
                      ? 'apps-outline'
                      : 'pricetag-outline'
                  }
                  size={18}
                  color={theme.accent}
                />
                <Text
                  style={[styles.pickerFieldText, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {selectedCategoryLabel}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={theme.textSecondary}
                />
              </Pressable>
              <Text style={[styles.helperText, { color: theme.mutedForeground }]}>
                Only expense categories can have budgets.
              </Text>
            </View>

            {/* Period Picker */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Period <Text style={{ color: theme.expense }}>*</Text>
              </Text>
              <Controller
                control={control}
                name="period"
                render={({ field: { value, onChange } }) => (
                  <View style={styles.periodGrid}>
                    {BUDGET_PERIOD_ORDER.map((periodOption) => {
                      const isSelected = value === periodOption;
                      return (
                        <Pressable
                          key={periodOption}
                          onPress={() => onChange(periodOption)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: isSelected }}
                          style={[
                            styles.periodChip,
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
                              styles.periodChipText,
                              {
                                color: isSelected
                                  ? theme.onAccent
                                  : theme.textSecondary,
                              },
                            ]}
                          >
                            {BUDGET_PERIOD_LABELS[periodOption]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              />
            </View>

            {/* Limit Amount */}
            <Controller
              control={control}
              name="limitAmount"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Limit Amount"
                  required
                  numeric
                  placeholder="0.00"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.limitAmount?.message}
                />
              )}
            />

            {/* Currency Code */}
            <View style={styles.section}>
              <Controller
                control={control}
                name="currencyCode"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    label="Currency Code"
                    placeholder={defaultCurrency}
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

            {/* Date Range */}
            <View style={styles.dateRow}>
              <View style={styles.dateCol}>
                <Controller
                  control={control}
                  name="startDate"
                  render={({ field: { value, onChange, onBlur } }) => (
                    <Input
                      label="Start Date"
                      placeholder="YYYY-MM-DD"
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={value ?? ''}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.startDate?.message}
                      helperText="Optional"
                    />
                  )}
                />
              </View>
              <View style={styles.dateCol}>
                <Controller
                  control={control}
                  name="endDate"
                  render={({ field: { value, onChange, onBlur } }) => (
                    <Input
                      label="End Date"
                      placeholder="YYYY-MM-DD"
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={value ?? ''}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.endDate?.message}
                      helperText="Optional"
                    />
                  )}
                />
              </View>
            </View>

            {/* Active Toggle */}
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
                    <Text style={[styles.switchTitle, { color: theme.text }]}>
                      Active budget
                    </Text>
                    <Text
                      style={[
                        styles.switchDescription,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Pause tracking without deleting this budget.
                    </Text>
                  </View>
                  <Switch
                    value={value}
                    onValueChange={onChange}
                    trackColor={{
                      false: theme.muted,
                      true: theme.accent,
                    }}
                    thumbColor="#FFFFFF"
                    accessibilityLabel="Active budget"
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
              title={isEditing ? 'Save Changes' : 'Create Budget'}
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

      <PickerSheet<number>
        visible={categoryPickerOpen}
        onClose={() => setCategoryPickerOpen(false)}
        title="Select Expense Category"
        subtitle="Only expense categories can be tracked by budgets"
        options={categoryOptions}
        selectedValue={selectedCategoryId ?? ALL_EXPENSES_SENTINEL}
        searchable
        searchPlaceholder="Search expense categories…"
        onSelect={(val) => {
          setValue(
            'categoryId',
            val === ALL_EXPENSES_SENTINEL ? null : val,
            { shouldValidate: true },
          );
        }}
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
  errorText: {
    flex: 1,
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  section: {
    gap: Spacing.xs + 2,
  },
  sectionLabel: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.medium,
  },
  pickerField: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.sm + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  pickerFieldText: {
    flex: 1,
    fontSize: Typography.scale.md.fontSize,
  },
  helperText: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  periodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  periodChip: {
    width: '48%',
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  periodChipText: {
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
  dateRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  dateCol: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.medium,
  },
  switchDescription: {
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
