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

import {
  AmountText,
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  RecurringFormModal,
  toCreateRecurringRequest,
  toToggleRecurringActiveRequest,
  toUpdateRecurringRequest,
  useCreateRecurringMutation,
  useDeleteRecurringMutation,
  useRecurringAccountsQuery,
  useRecurringCategoriesQuery,
  useRecurringTransactionsQuery,
  useUpdateRecurringMutation,
  type RecurringFilter,
  type RecurringFormValues,
} from '@/features/recurring';
import { useTheme } from '@/hooks/use-theme';
import { normalizeApiError } from '@/lib/api-client';
import { toast } from '@/stores/toastStore';
import type { RecurringTransaction } from '@/types/domain';

const FILTER_TABS: readonly { value: RecurringFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
];

export default function RecurringTransactionsScreen() {
  const theme = useTheme();
  const router = useRouter();

  const [filter, setFilter] = useState<RecurringFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringTransaction | null>(
    null,
  );
  const [apiError, setApiError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const recurringQuery = useRecurringTransactionsQuery(filter);
  const accountsQuery = useRecurringAccountsQuery();
  const categoriesQuery = useRecurringCategoriesQuery();

  const createMutation = useCreateRecurringMutation();
  const updateMutation = useUpdateRecurringMutation();
  const deleteMutation = useDeleteRecurringMutation();

  const schedules = useMemo(
    () => recurringQuery.data ?? [],
    [recurringQuery.data],
  );
  const accounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const handleOpenCreate = () => {
    setEditingItem(null);
    setApiError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item: RecurringTransaction) => {
    setEditingItem(item);
    setApiError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (
    values: RecurringFormValues,
    currencyCode?: string,
  ) => {
    setApiError(null);
    try {
      if (editingItem) {
        await updateMutation.mutateAsync({
          id: editingItem.id,
          payload: toUpdateRecurringRequest(values, currencyCode),
        });
        toast.success('Schedule updated');
      } else {
        await createMutation.mutateAsync(
          toCreateRecurringRequest(values, currencyCode),
        );
        toast.success('Schedule created');
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || 'Could not save recurring schedule.');
    }
  };

  const handleToggleActive = async (item: RecurringTransaction) => {
    if (togglingId !== null) {
      return;
    }
    setTogglingId(item.id);
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        payload: toToggleRecurringActiveRequest(item),
      });
      toast.success(item.isActive ? 'Schedule paused' : 'Schedule resumed');
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        'Update failed',
        normalized.message || 'Could not update schedule status.',
      );
    } finally {
      setTogglingId(null);
    }
  };

  const performDelete = async (item: RecurringTransaction) => {
    const title = item.merchant?.trim() || item.categoryName;
    try {
      await deleteMutation.mutateAsync(item.id);
      toast.success('Schedule deleted', `${title} has been removed.`);
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        'Delete failed',
        normalized.message || 'Could not delete recurring schedule.',
      );
    }
  };

  const handleConfirmDelete = (item: RecurringTransaction) => {
    const title = item.merchant?.trim() || item.categoryName;

    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (message: string) => boolean }
      ).confirm;
      if (!confirmFn || confirmFn(`Delete recurring schedule "${title}"?`)) {
        void performDelete(item);
      }
      return;
    }

    Alert.alert(
      'Delete Schedule',
      `Are you sure you want to delete "${title}"? Previously generated transactions will be kept.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void performDelete(item);
          },
        },
      ],
    );
  };

  const emptyStateCopy = (() => {
    if (filter === 'ACTIVE') {
      return {
        title: 'No active schedules',
        description:
          'Active recurring schedules will appear here. Resume a paused schedule or add a new one.',
      };
    }
    if (filter === 'PAUSED') {
      return {
        title: 'No paused schedules',
        description: 'Schedules you pause will appear here until resumed.',
      };
    }
    return {
      title: 'No recurring transactions yet',
      description:
        'Automate rent, subscriptions, or salary by creating a weekly or monthly schedule.',
    };
  })();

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
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.backButton,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: theme.text }]}>
          Recurring
        </Text>

        <Button
          title="Add"
          size="sm"
          variant="primary"
          onPress={handleOpenCreate}
          leftIcon={<Ionicons name="add" size={18} color={theme.onPrimary} />}
          accessibilityLabel="Add recurring transaction"
        />
      </View>

      {/* Filter Segmented Control */}
      <View style={styles.filterWrapper}>
        <View
          accessibilityRole="tablist"
          accessibilityLabel="Filter recurring schedules"
          style={[
            styles.filterBar,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          {FILTER_TABS.map((tab) => {
            const isSelected = filter === tab.value;
            return (
              <Pressable
                key={tab.value}
                onPress={() => setFilter(tab.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.filterTab,
                  isSelected && { backgroundColor: theme.accent },
                ]}
              >
                <Text
                  style={[
                    styles.filterTabLabel,
                    {
                      color: isSelected
                        ? theme.onAccent
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Schedule List */}
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={recurringQuery.isRefetching}
            onRefresh={() => {
              void recurringQuery.refetch();
            }}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      >
        {recurringQuery.isLoading ? (
          <View style={styles.skeletonList}>
            <Skeleton width="100%" height={148} />
            <Skeleton width="100%" height={148} />
            <Skeleton width="100%" height={148} />
          </View>
        ) : recurringQuery.isError ? (
          <View style={styles.errorState}>
            <EmptyState
              icon="cloud-offline-outline"
              title="Could not load schedules"
              description="Check your connection and try again."
            />
            <Button
              title="Retry"
              variant="secondary"
              onPress={() => {
                void recurringQuery.refetch();
              }}
            />
          </View>
        ) : schedules.length === 0 ? (
          <EmptyState
            icon="repeat-outline"
            title={emptyStateCopy.title}
            description={emptyStateCopy.description}
            actionLabel="Create Schedule"
            onAction={handleOpenCreate}
          />
        ) : (
          schedules.map((item) => {
            const title = item.merchant?.trim() || item.categoryName;
            const isToggling = togglingId === item.id;

            return (
              <Card key={item.id} style={styles.scheduleCard}>
                {/* Top Row: Title & Amount */}
                <View style={styles.cardTopRow}>
                  <View style={styles.titleBlock}>
                    <Text
                      style={[styles.cardTitle, { color: theme.text }]}
                      numberOfLines={1}
                    >
                      {title}
                    </Text>
                    <View style={styles.badgeRow}>
                      <Badge
                        label={item.frequency}
                        variant="transfer"
                        size="sm"
                      />
                      <Badge
                        label={item.isActive ? 'Active' : 'Paused'}
                        variant={item.isActive ? 'income' : 'warning'}
                        size="sm"
                      />
                    </View>
                  </View>

                  <AmountText
                    amount={item.amount}
                    currency={item.currencyCode}
                    transactionType={item.categoryType}
                    size="lg"
                    weight="bold"
                  />
                </View>

                {/* Metadata */}
                <View
                  style={[
                    styles.metaBox,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <Ionicons
                        name="calendar-outline"
                        size={14}
                        color={theme.textSecondary}
                      />
                      <Text
                        style={[
                          styles.metaText,
                          { color: theme.textSecondary },
                        ]}
                      >
                        Next:{' '}
                        <Text
                          style={{
                            color: theme.text,
                            fontWeight: Typography.weights.semibold,
                          }}
                        >
                          {item.nextExecutionDate}
                        </Text>
                      </Text>
                    </View>

                    {item.endDate ? (
                      <Text
                        style={[
                          styles.metaText,
                          { color: theme.mutedForeground },
                        ]}
                      >
                        Ends {item.endDate}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <Ionicons
                        name="wallet-outline"
                        size={14}
                        color={theme.textSecondary}
                      />
                      <Text
                        style={[styles.metaText, { color: theme.text }]}
                        numberOfLines={1}
                      >
                        {item.accountName}
                      </Text>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons
                        name="pricetag-outline"
                        size={14}
                        color={theme.textSecondary}
                      />
                      <Text
                        style={[styles.metaText, { color: theme.text }]}
                        numberOfLines={1}
                      >
                        {item.categoryName}
                      </Text>
                    </View>
                  </View>
                </View>

                {item.description ? (
                  <Text
                    style={[
                      styles.descriptionText,
                      { color: theme.textSecondary },
                    ]}
                    numberOfLines={2}
                  >
                    {item.description}
                  </Text>
                ) : null}

                {/* Action Row */}
                <View
                  style={[styles.cardActions, { borderTopColor: theme.border }]}
                >
                  <Pressable
                    disabled={isToggling}
                    onPress={() => {
                      void handleToggleActive(item);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      item.isActive
                        ? `Pause ${title}`
                        : `Resume ${title}`
                    }
                    style={({ pressed }) => [
                      styles.toggleButton,
                      {
                        backgroundColor: item.isActive
                          ? theme.warningSubtle
                          : theme.incomeSubtle,
                        opacity: isToggling ? 0.5 : pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={
                        item.isActive
                          ? 'pause-circle-outline'
                          : 'play-circle-outline'
                      }
                      size={18}
                      color={item.isActive ? theme.warning : theme.income}
                    />
                    <Text
                      style={[
                        styles.toggleLabel,
                        {
                          color: item.isActive ? theme.warning : theme.income,
                        },
                      ]}
                    >
                      {isToggling
                        ? 'Updating…'
                        : item.isActive
                          ? 'Pause'
                          : 'Resume'}
                    </Text>
                  </Pressable>

                  <View style={styles.iconActions}>
                    <Pressable
                      onPress={() => handleOpenEdit(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${title}`}
                      style={({ pressed }) => [
                        styles.iconActionButton,
                        pressed && { backgroundColor: theme.backgroundElement },
                      ]}
                    >
                      <Ionicons
                        name="create-outline"
                        size={19}
                        color={theme.textSecondary}
                      />
                    </Pressable>

                    <Pressable
                      onPress={() => handleConfirmDelete(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${title}`}
                      style={({ pressed }) => [
                        styles.iconActionButton,
                        pressed && { backgroundColor: theme.expenseSubtle },
                      ]}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={19}
                        color={theme.danger}
                      />
                    </Pressable>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      <RecurringFormModal
        visible={modalOpen}
        recurring={editingItem}
        accounts={accounts}
        categories={categories}
        isLoadingOptions={accountsQuery.isLoading || categoriesQuery.isLoading}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        apiError={apiError}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
          setApiError(null);
        }}
        onSubmit={(values, currencyCode) => {
          void handleSubmitForm(values, currencyCode);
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
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.xs + 2,
    borderBottomWidth: 1,
  },
  backButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: Typography.scale.lg.fontSize,
    lineHeight: Typography.scale.lg.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  filterWrapper: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm + 4,
    paddingBottom: Spacing.xs,
  },
  filterBar: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  filterTab: {
    flex: 1,
    minHeight: 42,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTabLabel: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.sm + 4,
  },
  skeletonList: {
    gap: Spacing.sm + 4,
  },
  errorState: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  scheduleCard: {
    gap: Spacing.sm + 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  titleBlock: {
    flex: 1,
    gap: Spacing.xs + 2,
  },
  cardTitle: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  metaBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs + 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  metaText: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  descriptionText: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toggleButton: {
    minHeight: 40,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm + 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toggleLabel: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  iconActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  iconActionButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
