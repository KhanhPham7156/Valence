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

import { Button, Input, PickerSheet, type PickerOption } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Category, CategoryType } from '@/types/domain';

import {
  categoryFormSchema,
  categoryToFormValues,
  type CategoryFormValues,
} from '../schemas/categorySchema';

export interface CategoryFormModalProps {
  visible: boolean;
  category?: Category | null;
  defaultType: CategoryType;
  defaultParentId?: number | null;
  parentCandidates: readonly Category[];
  isSubmitting?: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: CategoryFormValues) => void;
}

const COLOR_SWATCHES = [
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#2563EB',
  '#8B5CF6',
  '#EC4899',
  '#64748B',
] as const;

const ICON_PRESETS: readonly (keyof typeof Ionicons.glyphMap)[] = [
  'restaurant-outline',
  'cafe-outline',
  'cart-outline',
  'car-outline',
  'home-outline',
  'heart-outline',
  'film-outline',
  'briefcase-outline',
  'cash-outline',
  'gift-outline',
  'school-outline',
  'pricetag-outline',
];

const NO_PARENT_SENTINEL = -1;

export function CategoryFormModal({
  visible,
  category,
  defaultType,
  defaultParentId = null,
  parentCandidates,
  isSubmitting = false,
  apiError,
  onClose,
  onSubmit,
}: CategoryFormModalProps) {
  if (!visible) {
    return null;
  }

  return (
    <CategoryFormModalContent
      key={
        category
          ? `edit-cat-${category.id}`
          : `create-cat-${defaultType}-${defaultParentId ?? 'root'}`
      }
      category={category}
      defaultType={defaultType}
      defaultParentId={defaultParentId}
      parentCandidates={parentCandidates}
      isSubmitting={isSubmitting}
      apiError={apiError}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

interface CategoryFormModalContentProps {
  category?: Category | null;
  defaultType: CategoryType;
  defaultParentId: number | null;
  parentCandidates: readonly Category[];
  isSubmitting: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: CategoryFormValues) => void;
}

function CategoryFormModalContent({
  category,
  defaultType,
  defaultParentId,
  parentCandidates,
  isSubmitting,
  apiError,
  onClose,
  onSubmit,
}: CategoryFormModalContentProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isEditing = Boolean(category);
  const [parentPickerOpen, setParentPickerOpen] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: category
      ? categoryToFormValues(category)
      : {
          name: '',
          type: defaultType,
          parentCategoryId: defaultParentId,
          icon: ICON_PRESETS[0],
          color: COLOR_SWATCHES[0],
        },
  });

  const selectedParentId = useWatch({ control, name: 'parentCategoryId' });
  const selectedColor = useWatch({ control, name: 'color' });
  const selectedIcon = useWatch({ control, name: 'icon' });

  const selectableParents = useMemo(
    () => parentCandidates.filter((item) => item.id !== category?.id),
    [category?.id, parentCandidates],
  );

  const parentOptions = useMemo<PickerOption<number>[]>(
    () => [
      {
        value: NO_PARENT_SENTINEL,
        label: 'None (Top-level category)',
        icon: 'folder-outline',
      },
      ...selectableParents.map((item) => ({
        value: item.id,
        label: item.name,
        badge: item.isDefault ? 'Default' : undefined,
        icon: 'pricetag-outline' as const,
      })),
    ],
    [selectableParents],
  );

  const selectedParent = selectableParents.find(
    (item) => item.id === selectedParentId,
  );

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
              {isEditing ? 'Edit Category' : 'New Category'}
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
                  label="Category Name"
                  required
                  placeholder="e.g. Coffee, Side Hustle"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.name?.message}
                />
              )}
            />

            {/* Parent Category Picker */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Parent Category (Optional)
              </Text>
              <Pressable
                onPress={() => setParentPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Select parent category"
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
                      color: selectedParent ? theme.text : theme.textSecondary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {selectedParent
                    ? selectedParent.name
                    : 'None (Top-level category)'}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={theme.mutedForeground}
                />
              </Pressable>
            </View>

            {/* Icon Picker */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Icon
              </Text>
              <View style={styles.iconGrid}>
                {ICON_PRESETS.map((iconName) => {
                  const isSelected = selectedIcon === iconName;
                  return (
                    <Pressable
                      key={iconName}
                      onPress={() => setValue('icon', iconName)}
                      accessibilityRole="radio"
                      accessibilityLabel={`Icon ${iconName}`}
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.iconTile,
                        {
                          backgroundColor: isSelected
                            ? theme.accent
                            : theme.backgroundElement,
                          borderColor: isSelected ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <Ionicons
                        name={iconName}
                        size={20}
                        color={isSelected ? theme.onAccent : theme.text}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Color Swatches */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Color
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
              title={isEditing ? 'Save Changes' : 'Create Category'}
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
        visible={parentPickerOpen}
        onClose={() => setParentPickerOpen(false)}
        title="Parent Category"
        options={parentOptions}
        selectedValue={selectedParentId ?? NO_PARENT_SENTINEL}
        onSelect={(val) =>
          setValue(
            'parentCategoryId',
            val === NO_PARENT_SENTINEL ? null : val,
          )
        }
        searchable
        searchPlaceholder="Search parent categories…"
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
  },
  section: {
    gap: Spacing.xs + 2,
  },
  sectionLabel: {
    fontSize: Typography.scale.base.fontSize,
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
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
