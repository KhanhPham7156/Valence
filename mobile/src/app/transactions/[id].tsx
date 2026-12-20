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
import { useTranslation } from '@/i18n';
import { normalizeApiError } from '@/lib/api-client';
import { toast } from '@/stores/toastStore';

export default function TransactionDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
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
      toast.success(t('transactions.updatedToast'));
      setIsEditing(false);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || t('transactions.updateError'));
    }
  };

  const performDelete = async () => {
    if (!transactionId) return;
    try {
      await deleteMutation.mutateAsync(transactionId);
      toast.success(t('transactions.deletedToast'));
      router.back();
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        t('common.deleteFailed'),
        normalized.message || t('transactions.deleteError'),
      );
    }
  };

  const handleConfirmDelete = () => {
    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (message: string) => boolean }
      ).confirm;
      if (!confirmFn || confirmFn(t('transactions.deleteConfirmWeb'))) {
        void performDelete();
      }
      return;
    }

    Alert.alert(
      t('transactions.deleteConfirmTitle'),
      t('transactions.deleteConfirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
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
          accessibilityLabel={isEditing ? t('common.cancel') : t('common.back')}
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
          {isEditing
            ? t('transactions.editTitle')
            : t('transactions.detailTitle')}
        </Text>

        {transaction && !isEditing ? (
          <Pressable
            onPress={() => {
              setApiError(null);
              setIsEditing(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('transactions.editTitle')}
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
            title={t('transactions.invalidTitle')}
            description={t('transactions.invalidDesc')}
            actionLabel={t('common.back')}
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
            title={t('transactions.detailLoadErrorTitle')}
            description={t('transactions.detailLoadErrorDesc')}
          />
          <Button
            title={t('common.retry')}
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
          submitLabel={t('common.saveChanges')}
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
              label={
                transaction.categoryType === 'INCOME'
                  ? t('common.income')
                  : t('common.expense')
              }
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
              label={t('transactions.field.category')}
              value={transaction.categoryName}
              icon="pricetag-outline"
            />
            <DetailRow
              label={t('transactions.field.account')}
              value={transaction.accountName}
              icon="wallet-outline"
            />
            <DetailRow
              label={t('transactions.field.currency')}
              value={transaction.currencyCode}
              icon="cash-outline"
            />
            {transaction.merchant?.trim() ? (
              <DetailRow
                label={t('transactions.field.merchant')}
                value={transaction.merchant.trim()}
                icon="storefront-outline"
              />
            ) : null}
            {transaction.location?.trim() ? (
              <DetailRow
                label={t('transactions.field.location')}
                value={transaction.location.trim()}
                icon="location-outline"
              />
            ) : null}
            {transaction.description?.trim() ? (
              <DetailRow
                label={t('transactions.field.note')}
                value={transaction.description.trim()}
                icon="document-text-outline"
                multiline
              />
            ) : null}
          </Card>

          {/* Actions */}
          <View style={styles.detailActions}>
            <Button
              title={t('transactions.editButton')}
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
              title={t('transactions.deleteButton')}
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
