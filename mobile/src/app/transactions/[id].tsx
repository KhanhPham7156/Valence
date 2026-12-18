import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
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
  formatTransactionDateHeader,
  toUpdateTransactionRequest,
  TransactionForm,
  transactionToFormValues,
  useDeleteTransactionMutation,
  useTransactionAccounts,
  useTransactionCategories,
  useTransactionDetail,
  useUpdateTransactionMutation,
  type TransactionFormValues,
} from '@/features/transactions';
import { useTheme } from '@/hooks/use-theme';
import { normalizeApiError } from '@/lib/api-client';
import { toast } from '@/stores/toastStore';

export default function TransactionDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { id: rawId } = useLocalSearchParams<{ id?: string }>();

  const transactionId = useMemo(() => {
    const parsed = Number(rawId);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [rawId]);

  const [isEditing, setIsEditing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const detailQuery = useTransactionDetail(transactionId);
  const accountsQuery = useTransactionAccounts();
  const categoriesQuery = useTransactionCategories();
  const updateMutation = useUpdateTransactionMutation(transactionId ?? -1);
  const deleteMutation = useDeleteTransactionMutation();

  const transaction = detailQuery.data;

  const formInitialValues = useMemo(
    () => (transaction ? transactionToFormValues(transaction) : undefined),
    [transaction],
  );

  const handleUpdate = async (
    values: TransactionFormValues,
    currencyCode?: string,
  ) => {
    if (!transactionId) return;
    setApiError(null);
    try {
      const payload = toUpdateTransactionRequest(values, currencyCode);
      await updateMutation.mutateAsync(payload);
      toast.success('Transaction updated');
      setIsEditing(false);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || 'Could not update transaction.');
    }
  };

  const performDelete = async () => {
    if (!transactionId) return;
    try {
      await deleteMutation.mutateAsync(transactionId);
      toast.success('Transaction deleted');
      router.back();
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        'Delete failed',
        normalized.message || 'Could not delete transaction.',
      );
    }
  };

  const handleConfirmDelete = () => {
    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (message: string) => boolean }
      ).confirm;
      if (!confirmFn || confirmFn('Delete this transaction permanently?')) {
        void performDelete();
      }
      return;
    }

    Alert.alert(
      'Delete Transaction',
      'Are you sure you want to delete this transaction? Your account balance will be updated automatically.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void performDelete();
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
          onPress={() => {
            if (isEditing) {
              setIsEditing(false);
              setApiError(null);
            } else {
              router.back();
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? 'Cancel editing' : 'Go back'}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons
            name={isEditing ? 'close' : 'arrow-back'}
            size={22}
            color={theme.text}
          />
        </Pressable>

        <Text style={[styles.title, { color: theme.text }]}>
          {isEditing ? 'Edit Transaction' : 'Transaction Details'}
        </Text>

        {transaction && !isEditing ? (
          <Pressable
            onPress={() => {
              setApiError(null);
              setIsEditing(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Edit transaction"
            style={({ pressed }) => [
              styles.iconButton,
              pressed && { backgroundColor: theme.backgroundElement },
            ]}
          >
            <Ionicons name="create-outline" size={22} color={theme.accent} />
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {/* Body */}
      {transactionId === null ? (
        <View style={styles.centered}>
          <EmptyState
            icon="alert-circle-outline"
            title="Invalid transaction"
            description="The requested transaction ID is not valid."
            actionLabel="Go Back"
            onAction={() => router.back()}
          />
        </View>
      ) : detailQuery.isLoading ? (
        <View style={styles.skeletonBody}>
          <Skeleton width="100%" height={120} />
          <Skeleton width="100%" height={200} />
        </View>
      ) : detailQuery.isError || !transaction ? (
        <View style={styles.centered}>
          <EmptyState
            icon="cloud-offline-outline"
            title="Could not load transaction"
            description="This transaction may have been deleted or could not be reached."
          />
          <Button
            title="Retry"
            variant="secondary"
            onPress={() => {
              void detailQuery.refetch();
            }}
            style={styles.retryButton}
          />
        </View>
      ) : isEditing ? (
        <TransactionForm
          initialValues={formInitialValues}
          accounts={accountsQuery.data ?? []}
          categories={categoriesQuery.data ?? []}
          isLoadingOptions={
            accountsQuery.isLoading || categoriesQuery.isLoading
          }
          isSubmitting={updateMutation.isPending}
          submitLabel="Save Changes"
          apiError={apiError}
          onSubmit={(values, currencyCode) => {
            void handleUpdate(values, currencyCode);
          }}
          onCancel={() => {
            setIsEditing(false);
            setApiError(null);
          }}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.detailContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Amount Summary Card */}
          <Card style={styles.heroCard}>
            <Badge
              label={transaction.categoryType === 'INCOME' ? 'Income' : 'Expense'}
              variant={transaction.categoryType === 'INCOME' ? 'income' : 'expense'}
            />
            <AmountText
              amount={transaction.amount}
              currency={transaction.currencyCode || 'VND'}
              transactionType={transaction.categoryType}
              size="xl"
              weight="bold"
            />
            <Text style={[styles.heroTitle, { color: theme.text }]}>
              {transaction.merchant?.trim() || transaction.categoryName}
            </Text>
            <Text style={[styles.heroDate, { color: theme.textSecondary }]}>
              {formatTransactionDateHeader(transaction.transactionDate.slice(0, 10))} ·{' '}
              {transaction.transactionDate.slice(0, 10)}
            </Text>
          </Card>

          {/* Metadata Card */}
          <Card style={styles.metaCard}>
            <DetailRow
              label="Category"
              value={transaction.categoryName}
              icon="pricetag-outline"
            />
            <DetailRow
              label="Account"
              value={transaction.accountName}
              icon="wallet-outline"
            />
            <DetailRow
              label="Currency"
              value={transaction.currencyCode}
              icon="cash-outline"
            />
            {transaction.merchant?.trim() ? (
              <DetailRow
                label="Merchant"
                value={transaction.merchant.trim()}
                icon="storefront-outline"
              />
            ) : null}
            {transaction.location?.trim() ? (
              <DetailRow
                label="Location"
                value={transaction.location.trim()}
                icon="location-outline"
              />
            ) : null}
            {transaction.description?.trim() ? (
              <DetailRow
                label="Note"
                value={transaction.description.trim()}
                icon="document-text-outline"
                multiline
              />
            ) : null}
          </Card>

          {/* Actions */}
          <View style={styles.detailActions}>
            <Button
              title="Edit Transaction"
              variant="primary"
              onPress={() => {
                setApiError(null);
                setIsEditing(true);
              }}
              leftIcon={
                <Ionicons
                  name="create-outline"
                  size={18}
                  color={theme.onPrimary}
                />
              }
            />
            <Button
              title="Delete Transaction"
              variant="destructive"
              loading={deleteMutation.isPending}
              onPress={handleConfirmDelete}
              leftIcon={
                <Ionicons
                  name="trash-outline"
                  size={18}
                  color={theme.onPrimary}
                />
              }
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

interface DetailRowProps {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  multiline?: boolean;
}

function DetailRow({ label, value, icon, multiline = false }: DetailRowProps) {
  const theme = useTheme();

  return (
    <View style={[styles.detailRow, { borderBottomColor: theme.border }]}>
      <View style={styles.detailRowLabelGroup}>
        <Ionicons name={icon} size={16} color={theme.mutedForeground} />
        <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
          {label}
        </Text>
      </View>
      <Text
        style={[
          styles.detailValue,
          { color: theme.text },
          multiline && styles.detailValueMultiline,
        ]}
        numberOfLines={multiline ? undefined : 2}
      >
        {value}
      </Text>
    </View>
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
  headerSpacer: {
    width: 44,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  retryButton: {
    minWidth: 120,
  },
  skeletonBody: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  detailContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  heroCard: {
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingVertical: Spacing.lg,
  },
  heroTitle: {
    fontSize: Typography.scale.lg.fontSize,
    lineHeight: Typography.scale.lg.lineHeight,
    fontWeight: Typography.weights.semibold,
    marginTop: 2,
  },
  heroDate: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  metaCard: {
    gap: 0,
    paddingVertical: Spacing.xs,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.md,
  },
  detailRowLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  detailLabel: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.medium,
  },
  detailValueMultiline: {
    textAlign: 'right',
  },
  detailActions: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
