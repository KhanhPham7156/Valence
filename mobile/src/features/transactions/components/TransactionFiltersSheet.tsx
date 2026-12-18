import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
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

import { Button, Input, PickerSheet, type PickerOption } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Account, Category, CategoryType } from '@/types/domain';

import {
  DEFAULT_TRANSACTION_FILTERS,
  getPresetDateRange,
  validateFilterDraft,
  type DateRangePreset,
  type TransactionFilterState,
  type TransactionSortBy,
  type TransactionSortDir,
} from '../utils/transactionFilters';

export interface TransactionFiltersSheetProps {
  visible: boolean;
  onClose: () => void;
  filters: TransactionFilterState;
  onApply: (next: TransactionFilterState) => void;
  accounts: readonly Account[];
  categories: readonly Category[];
}

const TYPE_OPTIONS: readonly { value: CategoryType | undefined; label: string }[] = [
  { value: undefined, label: 'All' },
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'INCOME', label: 'Income' },
];

const SORT_BY_OPTIONS: readonly { value: TransactionSortBy; label: string }[] = [
  { value: 'transactionDate', label: 'Date' },
  { value: 'amount', label: 'Amount' },
  { value: 'createdAt', label: 'Created' },
];

const SORT_DIR_OPTIONS: readonly { value: TransactionSortDir; label: string }[] = [
  { value: 'desc', label: 'Descending' },
  { value: 'asc', label: 'Ascending' },
];

const DATE_PRESETS: readonly { value: DateRangePreset; label: string }[] = [
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'LAST_30_DAYS', label: 'Last 30 Days' },
  { value: 'THIS_YEAR', label: 'This Year' },
];

const ALL_SENTINEL = -1;

export function TransactionFiltersSheet({
  visible,
  onClose,
  filters,
  onApply,
  accounts,
  categories,
}: TransactionFiltersSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [wasVisible, setWasVisible] = useState(visible);
  const [draft, setDraft] = useState<TransactionFilterState>(filters);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(filters);
      setErrorMessage(null);
    }
  }

  const filteredCategories = useMemo(() => {
    if (!draft.type) {
      return categories;
    }
    return categories.filter((cat) => cat.type === draft.type);
  }, [categories, draft.type]);

  const accountOptions = useMemo<PickerOption<number>[]>(
    () => [
      { value: ALL_SENTINEL, label: 'All accounts', icon: 'wallet-outline' },
      ...accounts.map((acc) => ({
        value: acc.id,
        label: acc.name,
        badge: acc.currencyCode,
        description: acc.type.replaceAll('_', ' '),
        icon: 'card-outline' as const,
      })),
    ],
    [accounts],
  );

  const categoryOptions = useMemo<PickerOption<number>[]>(
    () => [
      { value: ALL_SENTINEL, label: 'All categories', icon: 'pricetag-outline' },
      ...filteredCategories.map((cat) => ({
        value: cat.id,
        label: cat.name,
        badge: cat.type,
        icon:
          cat.type === 'INCOME'
            ? ('arrow-down-circle-outline' as const)
            : ('arrow-up-circle-outline' as const),
      })),
    ],
    [filteredCategories],
  );

  const selectedAccount = accounts.find((acc) => acc.id === draft.accountId);
  const selectedCategory = categories.find((cat) => cat.id === draft.categoryId);

  const handleSelectType = (nextType: CategoryType | undefined) => {
    setDraft((prev) => {
      const currentCategory = categories.find((c) => c.id === prev.categoryId);
      const shouldClearCategory =
        nextType !== undefined &&
        currentCategory !== undefined &&
        currentCategory.type !== nextType;

      return {
        ...prev,
        type: nextType,
        categoryId: shouldClearCategory ? undefined : prev.categoryId,
      };
    });
  };

  const handleApplyPreset = (preset: DateRangePreset) => {
    const range = getPresetDateRange(preset);
    setDraft((prev) => ({
      ...prev,
      startDate: range.startDate,
      endDate: range.endDate,
    }));
    setErrorMessage(null);
  };

  const handleReset = () => {
    setDraft(DEFAULT_TRANSACTION_FILTERS);
    setErrorMessage(null);
  };

  const handleApply = () => {
    const validationError = validateFilterDraft(draft);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);
    onApply({
      ...draft,
      startDate: draft.startDate?.trim() || undefined,
      endDate: draft.endDate?.trim() || undefined,
      minAmount: draft.minAmount?.trim() || undefined,
      maxAmount: draft.maxAmount?.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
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
          accessibilityLabel="Close filters"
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
              Filter & Sort
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close filters"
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
            {errorMessage ? (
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
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Type */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Type
              </Text>
              <View style={styles.chipRow}>
                {TYPE_OPTIONS.map((option) => {
                  const isSelected = draft.type === option.value;
                  return (
                    <Pressable
                      key={option.label}
                      onPress={() => handleSelectType(option.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.chip,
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
                          styles.chipLabel,
                          {
                            color: isSelected
                              ? theme.onAccent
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
            </View>

            {/* Account & Category */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Account
              </Text>
              <Pressable
                onPress={() => setAccountPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Select account filter"
                style={[
                  styles.selectorField,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.selectorText,
                    {
                      color: selectedAccount ? theme.text : theme.textSecondary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {selectedAccount ? selectedAccount.name : 'All accounts'}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={theme.mutedForeground}
                />
              </Pressable>
            </View>

            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Category
              </Text>
              <Pressable
                onPress={() => setCategoryPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Select category filter"
                style={[
                  styles.selectorField,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.selectorText,
                    {
                      color: selectedCategory ? theme.text : theme.textSecondary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {selectedCategory ? selectedCategory.name : 'All categories'}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={theme.mutedForeground}
                />
              </Pressable>
            </View>

            {/* Date Range */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Date Range
              </Text>
              <View style={styles.presetRow}>
                {DATE_PRESETS.map((preset) => (
                  <Pressable
                    key={preset.value}
                    onPress={() => handleApplyPreset(preset.value)}
                    accessibilityRole="button"
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                ))}
                {draft.startDate || draft.endDate ? (
                  <Pressable
                    onPress={() =>
                      setDraft((prev) => ({
                        ...prev,
                        startDate: undefined,
                        endDate: undefined,
                      }))
                    }
                    accessibilityRole="button"
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: theme.muted,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        { color: theme.mutedForeground },
                      ]}
                    >
                      Clear
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.twoColRow}>
                <Input
                  label="From"
                  placeholder="YYYY-MM-DD"
                  value={draft.startDate ?? ''}
                  onChangeText={(value) =>
                    setDraft((prev) => ({ ...prev, startDate: value }))
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  containerStyle={styles.halfCol}
                />
                <Input
                  label="To"
                  placeholder="YYYY-MM-DD"
                  value={draft.endDate ?? ''}
                  onChangeText={(value) =>
                    setDraft((prev) => ({ ...prev, endDate: value }))
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  containerStyle={styles.halfCol}
                />
              </View>
            </View>

            {/* Amount Range */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Amount Range
              </Text>
              <View style={styles.twoColRow}>
                <Input
                  label="Min Amount"
                  placeholder="0"
                  numeric
                  value={draft.minAmount ?? ''}
                  onChangeText={(value) =>
                    setDraft((prev) => ({ ...prev, minAmount: value }))
                  }
                  containerStyle={styles.halfCol}
                />
                <Input
                  label="Max Amount"
                  placeholder="Any"
                  numeric
                  value={draft.maxAmount ?? ''}
                  onChangeText={(value) =>
                    setDraft((prev) => ({ ...prev, maxAmount: value }))
                  }
                  containerStyle={styles.halfCol}
                />
              </View>
            </View>

            {/* Sort By & Direction */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Sort By
              </Text>
              <View style={styles.chipRow}>
                {SORT_BY_OPTIONS.map((option) => {
                  const isSelected = draft.sortBy === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() =>
                        setDraft((prev) => ({ ...prev, sortBy: option.value }))
                      }
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.chip,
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
                          styles.chipLabel,
                          {
                            color: isSelected
                              ? theme.onAccent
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

              <View style={styles.chipRow}>
                {SORT_DIR_OPTIONS.map((option) => {
                  const isSelected = draft.sortDir === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() =>
                        setDraft((prev) => ({ ...prev, sortDir: option.value }))
                      }
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.chip,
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
                          styles.chipLabel,
                          {
                            color: isSelected
                              ? theme.onAccent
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
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Button
              title="Reset"
              variant="secondary"
              onPress={handleReset}
              style={styles.footerButton}
            />
            <Button
              title="Apply Filters"
              variant="primary"
              onPress={handleApply}
              style={styles.footerButton}
            />
          </View>
        </View>
      </KeyboardAvoidingView>

      <PickerSheet
        visible={accountPickerOpen}
        onClose={() => setAccountPickerOpen(false)}
        title="Filter by Account"
        options={accountOptions}
        selectedValue={draft.accountId ?? ALL_SENTINEL}
        onSelect={(value) =>
          setDraft((prev) => ({
            ...prev,
            accountId: value === ALL_SENTINEL ? undefined : value,
          }))
        }
        searchable
        searchPlaceholder="Search accounts…"
      />

      <PickerSheet
        visible={categoryPickerOpen}
        onClose={() => setCategoryPickerOpen(false)}
        title="Filter by Category"
        options={categoryOptions}
        selectedValue={draft.categoryId ?? ALL_SENTINEL}
        onSelect={(value) =>
          setDraft((prev) => ({
            ...prev,
            categoryId: value === ALL_SENTINEL ? undefined : value,
          }))
        }
        searchable
        searchPlaceholder="Search categories…"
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
    lineHeight: Typography.scale.sm.lineHeight,
  },
  section: {
    gap: Spacing.xs + 2,
  },
  sectionLabel: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  chip: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  chipLabel: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
    marginBottom: 2,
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
    fontWeight: Typography.weights.medium,
  },
  selectorField: {
    minHeight: 44,
    borderRadius: Radii.lg,
    borderWidth: 1,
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
  twoColRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  halfCol: {
    flex: 1,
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
