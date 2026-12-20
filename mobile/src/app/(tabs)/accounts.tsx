import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AmountText,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from '@/components/ui';
import { Spacing, Typography } from '@/constants/theme';
import {
  AccountCard,
  AccountFormModal,
  groupAccountsByType,
  sumActiveAccountBalances,
  toCreateAccountRequest,
  toUpdateAccountRequest,
  useAccountsQuery,
  useCreateAccountMutation,
  useDeleteAccountMutation,
  useUpdateAccountMutation,
  type AccountFormValues,
} from '@/features/accounts';
import {
  SepayMappingsSection,
  bankMappingKeys,
} from '@/features/bank-sync';
import { useTheme } from '@/hooks/use-theme';
import { normalizeApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import type { Account } from '@/types/domain';

export default function AccountsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const accountsQuery = useAccountsQuery();
  const createMutation = useCreateAccountMutation();
  const updateMutation = useUpdateAccountMutation();
  const deleteMutation = useDeleteAccountMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const accounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );
  const activeCount = useMemo(
    () => accounts.filter((acc) => acc.isActive).length,
    [accounts],
  );
  const netWorth = useMemo(
    () => sumActiveAccountBalances(accounts),
    [accounts],
  );
  const groups = useMemo(() => groupAccountsByType(accounts), [accounts]);

  const defaultCurrency =
    user?.defaultCurrency || accounts[0]?.currencyCode || 'VND';

  const handleOpenCreate = () => {
    setEditingAccount(null);
    setApiError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (account: Account) => {
    setEditingAccount(account);
    setApiError(null);
    setModalOpen(true);
  };

  const handleOpenTransactions = (account: Account) => {
    router.push({
      pathname: '/(tabs)/transactions',
      params: { accountId: String(account.id) },
    });
  };

  const handleSubmitForm = async (values: AccountFormValues) => {
    setApiError(null);
    try {
      if (editingAccount) {
        await updateMutation.mutateAsync({
          id: editingAccount.id,
          payload: toUpdateAccountRequest(values),
        });
        toast.success('Account updated');
      } else {
        await createMutation.mutateAsync(toCreateAccountRequest(values));
        toast.success('Account created');
      }
      setModalOpen(false);
      setEditingAccount(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || 'Could not save account.');
    }
  };

  const performDelete = async (account: Account) => {
    try {
      await deleteMutation.mutateAsync(account.id);
      toast.success('Account deleted', `${account.name} has been removed.`);
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        'Delete failed',
        normalized.message || 'Could not delete account.',
      );
    }
  };

  const handleConfirmDelete = (account: Account) => {
    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (message: string) => boolean }
      ).confirm;
      if (
        !confirmFn ||
        confirmFn(`Delete account "${account.name}"?`)
      ) {
        void performDelete(account);
      }
      return;
    }

    Alert.alert(
      'Delete Account',
      `Are you sure you want to delete "${account.name}"? Existing transaction history will be preserved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void performDelete(account);
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={accountsQuery.isRefetching}
            onRefresh={() => {
              void accountsQuery.refetch();
              void queryClient.invalidateQueries({
                queryKey: bankMappingKeys.all,
              });
            }}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      >
        {/* Net Worth Header Card */}
        <Card style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.heroCopy}>
              <Text style={[styles.heroLabel, { color: theme.textSecondary }]}>
                Total Net Worth
              </Text>
              {accountsQuery.isLoading ? (
                <Skeleton width={180} height={32} />
              ) : (
                <AmountText
                  amount={netWorth}
                  currency={defaultCurrency}
                  size="xl"
                  weight="bold"
                  tone="neutral"
                />
              )}
              <Text style={[styles.heroSub, { color: theme.mutedForeground }]}>
                Across {activeCount} active{' '}
                {activeCount === 1 ? 'account' : 'accounts'}
              </Text>
            </View>

            <Button
              title="Add"
              size="sm"
              variant="primary"
              onPress={handleOpenCreate}
              leftIcon={
                <Ionicons name="add" size={18} color={theme.onPrimary} />
              }
              accessibilityLabel="Add Account"
            />
          </View>
        </Card>

        {/* Body */}
        {accountsQuery.isLoading ? (
          <View style={styles.skeletonList}>
            <Skeleton width="100%" height={116} />
            <Skeleton width="100%" height={116} />
            <Skeleton width="100%" height={116} />
          </View>
        ) : accountsQuery.isError ? (
          <View style={styles.errorState}>
            <EmptyState
              icon="cloud-offline-outline"
              title="Could not load accounts"
              description="Check your connection and try again."
            />
            <Button
              title="Retry"
              variant="secondary"
              onPress={() => {
                void accountsQuery.refetch();
              }}
            />
          </View>
        ) : groups.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title="No accounts yet"
            description="Add your bank account, e-wallet, cash, or credit card to start tracking balances."
            actionLabel="Create First Account"
            onAction={handleOpenCreate}
          />
        ) : (
          groups.map((group) => (
            <View key={group.type} style={styles.groupSection}>
              <View style={styles.groupHeader}>
                <Text
                  style={[styles.groupTitle, { color: theme.textSecondary }]}
                >
                  {group.label} ({group.accounts.length})
                </Text>
                <AmountText
                  amount={group.subtotal}
                  currency={group.accounts[0]?.currencyCode || defaultCurrency}
                  size="sm"
                  weight="semibold"
                  tone="neutral"
                />
              </View>

              <View style={styles.groupList}>
                {group.accounts.map((account) => (
                  <AccountCard
                    key={account.id}
                    account={account}
                    onPress={handleOpenTransactions}
                    onEdit={handleOpenEdit}
                    onDelete={handleConfirmDelete}
                  />
                ))}
              </View>
            </View>
          ))
        )}

        <SepayMappingsSection accounts={accounts} />
      </ScrollView>

      <AccountFormModal
        visible={modalOpen}
        account={editingAccount}
        defaultCurrency={defaultCurrency}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        apiError={apiError}
        onClose={() => {
          setModalOpen(false);
          setEditingAccount(null);
          setApiError(null);
        }}
        onSubmit={(values) => {
          void handleSubmitForm(values);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  heroCard: {
    gap: Spacing.sm,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  heroCopy: {
    flex: 1,
    gap: 4,
  },
  heroLabel: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroSub: {
    fontSize: Typography.scale.xs.fontSize,
  },
  skeletonList: {
    gap: Spacing.sm + 4,
  },
  errorState: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  groupSection: {
    gap: Spacing.sm,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  groupTitle: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  groupList: {
    gap: Spacing.sm + 2,
  },
});
