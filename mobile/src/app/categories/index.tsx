import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  canModifyCategory,
  CategoryFormModal,
  toCreateCategoryRequest,
  toUpdateCategoryRequest,
  useCategoriesTreeQuery,
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useUpdateCategoryMutation,
  type CategoryFormValues,
} from '@/features/categories';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import { normalizeApiError } from '@/lib/api-client';
import { toast } from '@/stores/toastStore';
import type { Category, CategoryType } from '@/types/domain';

const SEGMENTS: readonly { value: CategoryType; labelKey: TranslationKey }[] = [
  { value: 'EXPENSE', labelKey: 'common.expense' },
  { value: 'INCOME', labelKey: 'common.income' },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export default function CategoriesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const [selectedType, setSelectedType] = useState<CategoryType>('EXPENSE');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [defaultParentId, setDefaultParentId] = useState<number | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const treeQuery = useCategoriesTreeQuery(selectedType);
  const createMutation = useCreateCategoryMutation();
  const updateMutation = useUpdateCategoryMutation();
  const deleteMutation = useDeleteCategoryMutation();

  const categories = useMemo(() => treeQuery.data ?? [], [treeQuery.data]);

  const handleOpenCreate = (parentId: number | null = null) => {
    setEditingCategory(null);
    setDefaultParentId(parentId);
    setApiError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (category: Category) => {
    if (!canModifyCategory(category)) {
      return;
    }
    setEditingCategory(category);
    setDefaultParentId(category.parentId ?? null);
    setApiError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (values: CategoryFormValues) => {
    setApiError(null);
    try {
      if (editingCategory) {
        await updateMutation.mutateAsync({
          id: editingCategory.id,
          payload: toUpdateCategoryRequest(values),
        });
        toast.success(t('categories.updatedToast'));
      } else {
        await createMutation.mutateAsync(toCreateCategoryRequest(values));
        toast.success(t('categories.createdToast'));
      }
      setModalOpen(false);
      setEditingCategory(null);
      setDefaultParentId(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || t('categories.saveError'));
    }
  };

  const performDelete = async (category: Category) => {
    try {
      await deleteMutation.mutateAsync(category.id);
      toast.success(
        t('categories.deletedToast'),
        t('categories.deletedToastDesc', { name: category.name }),
      );
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        t('common.deleteFailed'),
        normalized.message || t('categories.deleteError'),
      );
    }
  };

  const handleConfirmDelete = (category: Category) => {
    if (!canModifyCategory(category)) {
      return;
    }
    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (message: string) => boolean }
      ).confirm;
      if (
        !confirmFn ||
        confirmFn(t('categories.deleteConfirmWeb', { name: category.name }))
      ) {
        void performDelete(category);
      }
      return;
    }

    Alert.alert(
      t('categories.deleteConfirmTitle'),
      t('categories.deleteConfirmMessage', { name: category.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            void performDelete(category);
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      {/* Header */}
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
          {t('categories.title')}
        </Text>

        <Pressable
          onPress={() => handleOpenCreate(null)}
          accessibilityRole="button"
          accessibilityLabel={t('categories.addA11y')}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons name="add" size={24} color={theme.accent} />
        </Pressable>
      </View>

      {/* EXPENSE / INCOME Segment */}
      <View style={styles.segmentWrapper}>
        <View
          accessibilityRole="tablist"
          accessibilityLabel={t('categories.typeA11y')}
          style={[
            styles.segmentBar,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          {SEGMENTS.map((seg) => {
            const isSelected = seg.value === selectedType;
            const activeBg =
              seg.value === 'INCOME' ? theme.income : theme.expense;
            return (
              <Pressable
                key={seg.value}
                onPress={() => setSelectedType(seg.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.segmentButton,
                  isSelected && { backgroundColor: activeBg },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    {
                      color: isSelected
                        ? theme.onPrimary
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {t(seg.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Tree Content */}
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={treeQuery.isRefetching}
            onRefresh={() => {
              void treeQuery.refetch();
            }}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      >
        {treeQuery.isLoading ? (
          <View style={styles.skeletonList}>
            <Skeleton width="100%" height={76} />
            <Skeleton width="100%" height={76} />
            <Skeleton width="100%" height={76} />
          </View>
        ) : treeQuery.isError ? (
          <View style={styles.errorState}>
            <EmptyState
              icon="cloud-offline-outline"
              title={t('categories.loadError')}
              description={t('common.connectionError')}
            />
            <Button
              title={t('common.retry')}
              variant="secondary"
              onPress={() => {
                void treeQuery.refetch();
              }}
            />
          </View>
        ) : categories.length === 0 ? (
          <EmptyState
            icon="pricetags-outline"
            title={t('categories.emptyTitle', {
              type: t(
                selectedType === 'INCOME' ? 'common.income' : 'common.expense',
              ).toLowerCase(),
            })}
            description={t('categories.emptyDesc')}
            actionLabel={t('categories.emptyAction')}
            onAction={() => handleOpenCreate(null)}
          />
        ) : (
          categories.map((parent) => {
            const accent =
              parent.color && HEX_COLOR_RE.test(parent.color)
                ? parent.color
                : selectedType === 'INCOME'
                  ? theme.income
                  : theme.expense;
            const subcategories = parent.subcategories ?? [];
            const editable = canModifyCategory(parent);

            return (
              <Card key={parent.id} style={styles.categoryCard}>
                {/* Parent Row */}
                <View style={styles.parentRow}>
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: `${accent}22` },
                    ]}
                  >
                    <View
                      style={[styles.innerDot, { backgroundColor: accent }]}
                    />
                  </View>

                  <View style={styles.nameCol}>
                    <View style={styles.nameRow}>
                      <Text
                        style={[styles.parentName, { color: theme.text }]}
                        numberOfLines={1}
                      >
                        {parent.name}
                      </Text>
                      {parent.isDefault ? (
                        <Badge
                          label={t('common.default')}
                          variant="muted"
                          size="sm"
                        />
                      ) : null}
                    </View>
                    {subcategories.length > 0 ? (
                      <Text
                        style={[styles.subCount, { color: theme.textSecondary }]}
                      >
                        {subcategories.length === 1
                          ? t('categories.subcategorySingular', {
                              count: subcategories.length,
                            })
                          : t('categories.subcategoryPlural', {
                              count: subcategories.length,
                            })}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.rowActions}>
                    <Pressable
                      onPress={() => handleOpenCreate(parent.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Add subcategory under ${parent.name}`}
                      style={({ pressed }) => [
                        styles.actionBtn,
                        pressed && { backgroundColor: theme.backgroundElement },
                      ]}
                    >
                      <Ionicons
                        name="add-circle-outline"
                        size={20}
                        color={theme.accent}
                      />
                    </Pressable>

                    {editable ? (
                      <>
                        <Pressable
                          onPress={() => handleOpenEdit(parent)}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${parent.name}`}
                          style={({ pressed }) => [
                            styles.actionBtn,
                            pressed && {
                              backgroundColor: theme.backgroundElement,
                            },
                          ]}
                        >
                          <Ionicons
                            name="create-outline"
                            size={19}
                            color={theme.textSecondary}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => handleConfirmDelete(parent)}
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${parent.name}`}
                          style={({ pressed }) => [
                            styles.actionBtn,
                            pressed && {
                              backgroundColor: theme.expenseSubtle,
                            },
                          ]}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={19}
                            color={theme.danger}
                          />
                        </Pressable>
                      </>
                    ) : null}
                  </View>
                </View>

                {/* Subcategories */}
                {subcategories.length > 0 ? (
                  <View
                    style={[
                      styles.subList,
                      { borderTopColor: theme.border },
                    ]}
                  >
                    {subcategories.map((sub) => {
                      const subEditable = canModifyCategory(sub);
                      return (
                        <View key={sub.id} style={styles.subRow}>
                          <Ionicons
                            name="return-down-forward-outline"
                            size={16}
                            color={theme.mutedForeground}
                          />
                          <Text
                            style={[styles.subName, { color: theme.text }]}
                            numberOfLines={1}
                          >
                            {sub.name}
                          </Text>
                          {sub.isDefault ? (
                            <Badge
                              label={t('common.default')}
                              variant="muted"
                              size="sm"
                            />
                          ) : null}

                          {subEditable ? (
                            <View style={styles.rowActions}>
                              <Pressable
                                onPress={() => handleOpenEdit(sub)}
                                accessibilityRole="button"
                                accessibilityLabel={`Edit ${sub.name}`}
                                style={({ pressed }) => [
                                  styles.actionBtn,
                                  pressed && {
                                    backgroundColor: theme.backgroundElement,
                                  },
                                ]}
                              >
                                <Ionicons
                                  name="create-outline"
                                  size={18}
                                  color={theme.textSecondary}
                                />
                              </Pressable>
                              <Pressable
                                onPress={() => handleConfirmDelete(sub)}
                                accessibilityRole="button"
                                accessibilityLabel={`Delete ${sub.name}`}
                                style={({ pressed }) => [
                                  styles.actionBtn,
                                  pressed && {
                                    backgroundColor: theme.expenseSubtle,
                                  },
                                ]}
                              >
                                <Ionicons
                                  name="trash-outline"
                                  size={18}
                                  color={theme.danger}
                                />
                              </Pressable>
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </Card>
            );
          })
        )}
      </ScrollView>

      <CategoryFormModal
        visible={modalOpen}
        category={editingCategory}
        defaultType={selectedType}
        defaultParentId={defaultParentId}
        parentCandidates={categories}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        apiError={apiError}
        onClose={() => {
          setModalOpen(false);
          setEditingCategory(null);
          setDefaultParentId(null);
          setApiError(null);
        }}
        onSubmit={(values) => {
          void handleSubmitForm(values);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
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
  segmentWrapper: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm + 4,
    paddingBottom: Spacing.xs,
  },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.sm + 2,
  },
  skeletonList: {
    gap: Spacing.sm + 2,
  },
  errorState: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  categoryCard: {
    padding: 0,
    overflow: 'hidden',
  },
  parentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    gap: Spacing.sm + 2,
  },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerDot: {
    width: 12,
    height: 12,
    borderRadius: Radii.full,
  },
  nameCol: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  parentName: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    fontWeight: Typography.weights.semibold,
    flexShrink: 1,
  },
  subCount: {
    fontSize: Typography.scale.xs.fontSize,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionBtn: {
    minWidth: 38,
    minHeight: 38,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingLeft: Spacing.lg + Spacing.sm,
    paddingRight: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: Spacing.sm,
  },
  subName: {
    flex: 1,
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.medium,
  },
});
