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
  ReconcileBalanceModal,
  bankMappingKeys,
  useBankMappingsQuery,
  useCreateBankMappingMutation,
  useDeleteBankMappingMutation,
  useReconcileBalanceMutation,
  useSyncBankMappingMutation,
  useUpdateBankMappingMutation,
  type BankAccountMappingResponse,
  type ReconcileBalanceRequest,
} from '@/features/bank-sync';
import type { InlineSepayValues } from '@/features/accounts/components/InlineSepayLinkFields';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { normalizeApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import type { Account } from '@/types/domain';

export default function AccountsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const accountsQuery = useAccountsQuery();
  const mappingsQuery = useBankMappingsQuery();
  const createMutation = useCreateAccountMutation();
  const updateMutation = useUpdateAccountMutation();
  const deleteMutation = useDeleteAccountMutation();
  const createMappingMutation = useCreateBankMappingMutation();
  const updateMappingMutation = useUpdateBankMappingMutation();
  const deleteMappingMutation = useDeleteBankMappingMutation();
  const reconcileMutation = useReconcileBalanceMutation();
  const syncMappingMutation = useSyncBankMappingMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [reconcileMapping, setReconcileMapping] =
    useState<BankAccountMappingResponse | null>(null);
  const [reconcileError, setReconcileError] = useState<string | null>(null);

  const accounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );
  const mappingsByAccountId = useMemo(() => {
    const map = new Map<number, BankAccountMappingResponse>();
    for (const item of mappingsQuery.data ?? []) {
      map.set(item.accountId, item);
    }
    return map;
  }, [mappingsQuery.data]);
  const editingMapping = editingAccount
    ? (mappingsByAccountId.get(editingAccount.id) ?? null)
    : null;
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

  const handleSubmitForm = async (
    values: AccountFormValues,
    sepay: InlineSepayValues,
  ) => {
    setApiError(null);
    try {
      if (editingAccount) {
        const updated = await updateMutation.mutateAsync({
          id: editingAccount.id,
          payload: toUpdateAccountRequest(values),
        });

        if (values.type === 'BANK') {
          const prev = mappingsByAccountId.get(editingAccount.id) ?? null;
          try {
            if (!prev && sepay.enabled) {
              await createMappingMutation.mutateAsync({
                accountId: updated.id,
                provider: 'SEPAY',
                gateway: sepay.gateway.trim() || undefined,
                accountNumber: sepay.accountNumber.trim(),
                subAccount: sepay.subAccount.trim() || undefined,
                autoSyncEnabled: sepay.autoSyncEnabled,
                sepayBankAccountId: sepay.sepayBankAccountId.trim() || undefined,
              });
            } else if (prev && sepay.enabled) {
              await updateMappingMutation.mutateAsync({
                id: prev.id,
                payload: {
                  gateway: sepay.gateway.trim(),
                  accountNumber: sepay.accountNumber.trim(),
                  subAccount: sepay.subAccount.trim(),
                  autoSyncEnabled: sepay.autoSyncEnabled,
                  sepayBankAccountId: sepay.sepayBankAccountId.trim(),
                },
              });
            } else if (prev && !sepay.enabled) {
              await deleteMappingMutation.mutateAsync(prev.id);
            }
          } catch (linkError) {
            const normalizedLink = normalizeApiError(linkError);
            toast.error(
              t('accounts.sepayUpdateFailed'),
              normalizedLink.message || t('accounts.sepayUpdateFailedDesc'),
            );
          }
        }

        toast.success(t('accounts.updatedToast'));
      } else {
        const created = await createMutation.mutateAsync(
          toCreateAccountRequest(values),
        );

        if (values.type === 'BANK' && sepay.enabled) {
          try {
            await createMappingMutation.mutateAsync({
              accountId: created.id,
              provider: 'SEPAY',
              gateway: sepay.gateway.trim() || undefined,
              accountNumber: sepay.accountNumber.trim(),
              subAccount: sepay.subAccount.trim() || undefined,
              autoSyncEnabled: sepay.autoSyncEnabled,
              sepayBankAccountId: sepay.sepayBankAccountId.trim() || undefined,
            });
          } catch (linkError) {
            const normalizedLink = normalizeApiError(linkError);
            toast.error(
              t('accounts.sepayLinkFailed'),
              normalizedLink.message || t('accounts.sepayLinkFailedDesc'),
            );
          }
        }

        toast.success(t('accounts.createdToast'));
      }
      setModalOpen(false);
      setEditingAccount(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || t('accounts.saveError'));
    }
  };

  const handleToggleReveal = (mappingId: number) => {
    setRevealedIds((prev) => ({ ...prev, [mappingId]: !prev[mappingId] }));
  };

  const handleToggleAutoSync = async (mapping: BankAccountMappingResponse) => {
    setTogglingId(mapping.id);
    try {
      const updated = await updateMappingMutation.mutateAsync({
        id: mapping.id,
        payload: { autoSyncEnabled: !mapping.autoSyncEnabled },
      });
      toast.info(
        updated.autoSyncEnabled
          ? t('accounts.autoSyncEnabled')
          : t('accounts.autoSyncPaused'),
      );
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        t('common.updateFailed'),
        normalized.message || t('accounts.autoSyncError'),
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleSyncMapping = async (mapping: BankAccountMappingResponse) => {
    setSyncingId(mapping.id);
    try {
      const result = await syncMappingMutation.mutateAsync(mapping.id);
      toast.success(
        t('accounts.syncedToast'),
        t('accounts.syncedSummary', {
          imported: result.importedCount,
          matched: result.matchedExistingCount,
          skipped: result.skippedCount,
        }),
      );
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        t('accounts.syncFailed'),
        normalized.message || t('accounts.syncFailedDesc'),
      );
    } finally {
      setSyncingId(null);
    }
  };

  const handleReconcile = async (
    mapping: BankAccountMappingResponse,
    payload: ReconcileBalanceRequest,
  ) => {
    setReconcileError(null);
    try {
      await reconcileMutation.mutateAsync({ id: mapping.id, payload });
      toast.success(t('accounts.reconciledToast'));
      setReconcileMapping(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setReconcileError(normalized.message || t('accounts.reconcileError'));
    }
  };

  const performDelete = async (account: Account) => {
    try {
      await deleteMutation.mutateAsync(account.id);
      toast.success(
        t('accounts.deletedToast'),
        t('accounts.deletedToastDesc', { name: account.name }),
      );
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        t('common.deleteFailed'),
        normalized.message || t('accounts.deleteError'),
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
        confirmFn(t('accounts.deleteConfirmWeb', { name: account.name }))
      ) {
        void performDelete(account);
      }
      return;
    }

    Alert.alert(
      t('accounts.deleteConfirmTitle'),
      t('accounts.deleteConfirmMessage', { name: account.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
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
                {t('accounts.totalNetWorth')}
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
                {activeCount === 1
                  ? t('accounts.acrossActiveSingular', { count: activeCount })
                  : t('accounts.acrossActivePlural', { count: activeCount })}
              </Text>
            </View>

            <Button
              title={t('common.add')}
              size="sm"
              variant="primary"
              onPress={handleOpenCreate}
              leftIcon={
                <Ionicons name="add" size={18} color={theme.onPrimary} />
              }
              accessibilityLabel={t('accounts.addA11y')}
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
              title={t('accounts.loadError')}
              description={t('common.connectionError')}
            />
            <Button
              title={t('common.retry')}
              variant="secondary"
              onPress={() => {
                void accountsQuery.refetch();
              }}
            />
          </View>
        ) : groups.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title={t('accounts.emptyTitle')}
            description={t('accounts.emptyDesc')}
            actionLabel={t('accounts.emptyAction')}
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
                {group.accounts.map((account) => {
                  const mapping = mappingsByAccountId.get(account.id) ?? null;
                  return (
                    <AccountCard
                      key={account.id}
                      account={account}
                      mapping={mapping}
                      isRevealed={
                        mapping ? Boolean(revealedIds[mapping.id]) : false
                      }
                      isSyncing={mapping ? syncingId === mapping.id : false}
                      isToggling={mapping ? togglingId === mapping.id : false}
                      onPress={handleOpenTransactions}
                      onEdit={handleOpenEdit}
                      onDelete={handleConfirmDelete}
                      onToggleReveal={handleToggleReveal}
                      onToggleAutoSync={(item) => {
                        void handleToggleAutoSync(item);
                      }}
                      onSync={(item) => {
                        void handleSyncMapping(item);
                      }}
                      onReconcile={(item) => {
                        setReconcileError(null);
                        setReconcileMapping(item);
                      }}
                    />
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <AccountFormModal
        visible={modalOpen}
        account={editingAccount}
        existingMapping={editingMapping}
        defaultCurrency={defaultCurrency}
        isSubmitting={
          createMutation.isPending ||
          updateMutation.isPending ||
          createMappingMutation.isPending ||
          updateMappingMutation.isPending ||
          deleteMappingMutation.isPending
        }
        apiError={apiError}
        onClose={() => {
          setModalOpen(false);
          setEditingAccount(null);
          setApiError(null);
        }}
        onSubmit={(values, sepay) => {
          void handleSubmitForm(values, sepay);
        }}
      />

      <ReconcileBalanceModal
        visible={reconcileMapping !== null}
        mapping={reconcileMapping}
        isSubmitting={reconcileMutation.isPending}
        apiError={reconcileError}
        onClose={() => {
          setReconcileMapping(null);
          setReconcileError(null);
        }}
        onMatchReported={(mapping) => {
          void handleReconcile(mapping, {});
        }}
        onApplyActual={(mapping, payload) => {
          void handleReconcile(mapping, payload);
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
