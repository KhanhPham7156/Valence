import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import {
  AmountText,
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from '@/components/ui';
import { ENV } from '@/constants/env';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { normalizeApiError } from '@/lib/api-client';
import { formatSignedAmount } from '@/lib/money';
import { toast } from '@/stores/toastStore';
import type { Account } from '@/types/domain';

import {
  useBankMappingsQuery,
  useCreateBankMappingMutation,
  useDeleteBankMappingMutation,
  useReconcileBalanceMutation,
  useSyncBankMappingMutation,
  useUpdateBankMappingMutation,
} from '../hooks/useBankMappings';
import {
  buildWebhookUrl,
  calculateDiscrepancy,
  hasBalanceDiscrepancy,
  toCreateBankMappingRequest,
  toUpdateBankMappingRequest,
  type BankMappingFormValues,
} from '../schemas/bankSyncSchema';
import type {
  BankAccountMappingResponse,
  ReconcileBalanceRequest,
} from '../types';
import { BankMappingModal } from './BankMappingModal';
import { ReconcileBalanceModal } from './ReconcileBalanceModal';

export interface SepayMappingsSectionProps {
  accounts: readonly Account[];
}

function formatSyncTimestamp(raw: string | null): string {
  if (!raw) {
    return 'Never synced';
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(parsed);
  } catch {
    return raw;
  }
}

export function SepayMappingsSection({ accounts }: SepayMappingsSectionProps) {
  const theme = useTheme();
  const mappingsQuery = useBankMappingsQuery();
  const createMutation = useCreateBankMappingMutation();
  const updateMutation = useUpdateBankMappingMutation();
  const deleteMutation = useDeleteBankMappingMutation();
  const reconcileMutation = useReconcileBalanceMutation();
  const syncMutation = useSyncBankMappingMutation();

  const [mappingModalOpen, setMappingModalOpen] = useState(false);
  const [editingMapping, setEditingMapping] =
    useState<BankAccountMappingResponse | null>(null);
  const [mappingApiError, setMappingApiError] = useState<string | null>(null);

  const [reconcilingMapping, setReconcilingMapping] =
    useState<BankAccountMappingResponse | null>(null);
  const [reconcileApiError, setReconcileApiError] = useState<string | null>(
    null,
  );

  const [syncingMappingId, setSyncingMappingId] = useState<number | null>(null);
  const [togglingMappingId, setTogglingMappingId] = useState<number | null>(
    null,
  );

  const mappings = useMemo(
    () => mappingsQuery.data ?? [],
    [mappingsQuery.data],
  );
  const webhookUrl = useMemo(() => buildWebhookUrl(ENV.apiBaseUrl), []);
  const apiSyncConfigured = useMemo(
    () =>
      mappings.length === 0 ||
      mappings.some((item) => item.apiSyncConfigured),
    [mappings],
  );

  const handleCopyOrShareWebhook = async () => {
    if (Platform.OS === 'web') {
      const clipboard = (
        globalThis as {
          navigator?: { clipboard?: { writeText?: (v: string) => Promise<void> } };
        }
      ).navigator?.clipboard;

      if (clipboard?.writeText) {
        try {
          await clipboard.writeText(webhookUrl);
          toast.success('Webhook URL copied');
          return;
        } catch {
          toast.error('Copy failed', 'Unable to write to clipboard.');
          return;
        }
      }
      toast.info('SePay Webhook URL', webhookUrl);
      return;
    }

    try {
      await Share.share({
        message: webhookUrl,
        title: 'SePay Webhook URL',
      });
    } catch {
      toast.error('Share failed', 'Could not open share sheet.');
    }
  };

  const handleOpenCreate = () => {
    setEditingMapping(null);
    setMappingApiError(null);
    setMappingModalOpen(true);
  };

  const handleOpenEdit = (mapping: BankAccountMappingResponse) => {
    setEditingMapping(mapping);
    setMappingApiError(null);
    setMappingModalOpen(true);
  };

  const handleSubmitMapping = async (values: BankMappingFormValues) => {
    setMappingApiError(null);
    try {
      if (editingMapping) {
        await updateMutation.mutateAsync({
          id: editingMapping.id,
          payload: toUpdateBankMappingRequest(values),
        });
        toast.success('Bank mapping updated');
      } else {
        await createMutation.mutateAsync(toCreateBankMappingRequest(values));
        toast.success('Bank account linked');
      }
      setMappingModalOpen(false);
      setEditingMapping(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setMappingApiError(normalized.message || 'Could not save bank mapping.');
    }
  };

  const handleToggleAutoSync = async (
    mapping: BankAccountMappingResponse,
    nextEnabled: boolean,
  ) => {
    setTogglingMappingId(mapping.id);
    try {
      await updateMutation.mutateAsync({
        id: mapping.id,
        payload: { autoSyncEnabled: nextEnabled },
      });
      toast.success(
        nextEnabled ? 'Auto-sync enabled' : 'Auto-sync paused',
        `${mapping.gateway || 'Bank'} • ${mapping.accountNumber}`,
      );
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        'Update failed',
        normalized.message || 'Could not toggle auto-sync.',
      );
    } finally {
      setTogglingMappingId(null);
    }
  };

  const performDelete = async (mapping: BankAccountMappingResponse) => {
    try {
      await deleteMutation.mutateAsync(mapping.id);
      toast.success(
        'Mapping removed',
        'Existing transaction history has been preserved.',
      );
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        'Delete failed',
        normalized.message || 'Could not remove bank mapping.',
      );
    }
  };

  const handleConfirmDelete = (mapping: BankAccountMappingResponse) => {
    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (message: string) => boolean }
      ).confirm;
      if (
        !confirmFn ||
        confirmFn(
          `Remove SePay mapping for ${mapping.accountNumber}? Existing transactions will be kept.`,
        )
      ) {
        void performDelete(mapping);
      }
      return;
    }

    Alert.alert(
      'Remove Bank Mapping',
      `Disconnect ${mapping.gateway || 'Bank'} (${mapping.accountNumber}) from "${mapping.accountName}"? Existing transaction history will be preserved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void performDelete(mapping);
          },
        },
      ],
    );
  };

  const handleSyncNow = async (mapping: BankAccountMappingResponse) => {
    setSyncingMappingId(mapping.id);
    try {
      const res = await syncMutation.mutateAsync(mapping.id);
      toast.success(
        'Sync complete',
        `${res.importedCount} imported, ${res.matchedExistingCount} matched, ${res.skippedCount} skipped.`,
      );
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        'Sync failed',
        normalized.message || 'Could not sync transactions from SePay.',
      );
    } finally {
      setSyncingMappingId(null);
    }
  };

  const handleMatchReported = async (mapping: BankAccountMappingResponse) => {
    setReconcileApiError(null);
    try {
      await reconcileMutation.mutateAsync({ id: mapping.id, payload: {} });
      toast.success('Balance reconciled');
      setReconcilingMapping(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setReconcileApiError(
        normalized.message || 'Could not reconcile balance.',
      );
    }
  };

  const handleApplyActual = async (
    mapping: BankAccountMappingResponse,
    payload: ReconcileBalanceRequest,
  ) => {
    setReconcileApiError(null);
    try {
      await reconcileMutation.mutateAsync({ id: mapping.id, payload });
      toast.success('Balance reconciled');
      setReconcilingMapping(null);
    } catch (error) {
      const normalized = normalizeApiError(error);
      setReconcileApiError(
        normalized.message || 'Could not reconcile balance.',
      );
    }
  };

  return (
    <View style={styles.section}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            Đồng bộ ngân hàng (SePay)
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.mutedForeground }]}>
            Auto-ingest personal bank transfers into your Valence wallets
          </Text>
        </View>
        <Button
          title="Link Bank"
          size="sm"
          variant="secondary"
          disabled={accounts.length === 0}
          onPress={handleOpenCreate}
          leftIcon={<Ionicons name="link-outline" size={16} color={theme.text} />}
        />
      </View>

      {/* Webhook URL Banner */}
      <Card padding="sm" style={styles.webhookCard}>
        <View style={styles.webhookRow}>
          <View style={styles.webhookCopy}>
            <Text style={[styles.webhookLabel, { color: theme.textSecondary }]}>
              SePay Webhook URL
            </Text>
            <Text
              selectable
              numberOfLines={2}
              style={[styles.webhookUrl, { color: theme.text }]}
            >
              {webhookUrl}
            </Text>
          </View>
          <Button
            title={Platform.OS === 'web' ? 'Copy' : 'Share'}
            size="sm"
            variant="secondary"
            onPress={() => {
              void handleCopyOrShareWebhook();
            }}
            leftIcon={
              <Ionicons
                name={
                  Platform.OS === 'web' ? 'copy-outline' : 'share-outline'
                }
                size={15}
                color={theme.text}
              />
            }
          />
        </View>
      </Card>

      {/* Mappings List */}
      {mappingsQuery.isLoading ? (
        <View style={styles.skeletonList}>
          <Skeleton width="100%" height={128} />
        </View>
      ) : mappingsQuery.isError ? (
        <Card style={styles.errorCard}>
          <Text style={[styles.errorCardText, { color: theme.textSecondary }]}>
            Could not load SePay bank mappings.
          </Text>
          <Button
            title="Retry"
            size="sm"
            variant="secondary"
            onPress={() => {
              void mappingsQuery.refetch();
            }}
          />
        </Card>
      ) : mappings.length === 0 ? (
        <EmptyState
          icon="swap-horizontal-outline"
          title="No bank accounts linked"
          description={
            accounts.length === 0
              ? 'Create a Valence wallet first to link your bank account via SePay.'
              : 'Link your bank account number so SePay webhooks automatically record incoming and outgoing transfers.'
          }
          actionLabel={accounts.length > 0 ? 'Link Bank Account' : undefined}
          onAction={accounts.length > 0 ? handleOpenCreate : undefined}
        />
      ) : (
        <View style={styles.mappingList}>
          {mappings.map((mapping) => {
            const discrepancy = calculateDiscrepancy(
              mapping.lastReportedBalance,
              mapping.accountCurrentBalance,
            );
            const hasDiff = hasBalanceDiscrepancy(discrepancy);
            const isSyncing = syncingMappingId === mapping.id;
            const isToggling = togglingMappingId === mapping.id;

            return (
              <Card key={mapping.id} padding="md" style={styles.mappingCard}>
                {/* Card Top Row */}
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleCol}>
                    <View style={styles.cardTitleRow}>
                      <Text
                        style={[styles.gatewayName, { color: theme.text }]}
                        numberOfLines={1}
                      >
                        {mapping.gateway || 'Bank'} • {mapping.accountNumber}
                      </Text>
                      {mapping.subAccount ? (
                        <Badge
                          label={`VA ${mapping.subAccount}`}
                          variant="muted"
                          size="sm"
                        />
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.walletSub,
                        { color: theme.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      Wallet: {mapping.accountName}
                    </Text>
                  </View>

                  <View style={styles.switchWrap}>
                    <Switch
                      value={mapping.autoSyncEnabled}
                      disabled={isToggling}
                      onValueChange={(next) => {
                        void handleToggleAutoSync(mapping, next);
                      }}
                      accessibilityLabel={`Auto-sync for ${mapping.accountNumber}`}
                      trackColor={{
                        false: theme.border,
                        true: theme.accent,
                      }}
                    />
                  </View>
                </View>

                {/* Balances & Discrepancy */}
                <View
                  style={[
                    styles.balanceBox,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.balanceRow}>
                    <Text
                      style={[
                        styles.balanceLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Valence Balance
                    </Text>
                    <AmountText
                      amount={mapping.accountCurrentBalance}
                      currency={mapping.accountCurrencyCode}
                      signed={false}
                      tone="neutral"
                      size="sm"
                      weight="semibold"
                    />
                  </View>

                  <View style={styles.balanceRow}>
                    <Text
                      style={[
                        styles.balanceLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Bank Reported
                    </Text>
                    {mapping.lastReportedBalance !== null ? (
                      <AmountText
                        amount={mapping.lastReportedBalance}
                        currency={mapping.accountCurrencyCode}
                        signed={false}
                        tone="neutral"
                        size="sm"
                        weight="semibold"
                      />
                    ) : (
                      <Text
                        style={[
                          styles.notReportedText,
                          { color: theme.mutedForeground },
                        ]}
                      >
                        Not reported
                      </Text>
                    )}
                  </View>

                  <View style={styles.statusRow}>
                    <Text
                      style={[
                        styles.syncTime,
                        { color: theme.mutedForeground },
                      ]}
                    >
                      Last sync: {formatSyncTimestamp(mapping.lastSyncedAt)}
                    </Text>
                    {discrepancy !== null ? (
                      hasDiff ? (
                        <Badge
                          label={`Diff ${formatSignedAmount(discrepancy, mapping.accountCurrencyCode)}`}
                          variant="warning"
                          size="sm"
                        />
                      ) : (
                        <Badge label="Matched" variant="income" size="sm" />
                      )
                    ) : null}
                  </View>
                </View>

                {/* Action Row */}
                <View style={styles.actionsRow}>
                  <Button
                    title="Khớp số dư"
                    size="sm"
                    variant={hasDiff ? 'primary' : 'secondary'}
                    onPress={() => {
                      setReconcileApiError(null);
                      setReconcilingMapping(mapping);
                    }}
                    style={styles.actionButton}
                  />

                  {mapping.apiSyncConfigured ? (
                    <Button
                      title="Đồng bộ ngay"
                      size="sm"
                      variant="secondary"
                      loading={isSyncing}
                      onPress={() => {
                        void handleSyncNow(mapping);
                      }}
                      style={styles.actionButton}
                    />
                  ) : null}

                  <Pressable
                    onPress={() => handleOpenEdit(mapping)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit mapping ${mapping.accountNumber}`}
                    style={({ pressed }) => [
                      styles.iconAction,
                      {
                        borderColor: theme.border,
                        backgroundColor: pressed
                          ? theme.backgroundElement
                          : 'transparent',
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
                    onPress={() => handleConfirmDelete(mapping)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete mapping ${mapping.accountNumber}`}
                    style={({ pressed }) => [
                      styles.iconAction,
                      {
                        borderColor: theme.border,
                        backgroundColor: pressed
                          ? theme.expenseSubtle
                          : 'transparent',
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
              </Card>
            );
          })}
        </View>
      )}

      <BankMappingModal
        visible={mappingModalOpen}
        mapping={editingMapping}
        accounts={accounts}
        apiSyncConfigured={apiSyncConfigured}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        apiError={mappingApiError}
        onClose={() => {
          setMappingModalOpen(false);
          setEditingMapping(null);
          setMappingApiError(null);
        }}
        onSubmit={(values) => {
          void handleSubmitMapping(values);
        }}
      />

      <ReconcileBalanceModal
        visible={Boolean(reconcilingMapping)}
        mapping={reconcilingMapping}
        isSubmitting={reconcileMutation.isPending}
        apiError={reconcileApiError}
        onClose={() => {
          setReconcilingMapping(null);
          setReconcileApiError(null);
        }}
        onMatchReported={(target) => {
          void handleMatchReported(target);
        }}
        onApplyActual={(target, payload) => {
          void handleApplyActual(target, payload);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.sm + 2,
    marginTop: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sectionTitleWrap: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionSubtitle: {
    fontSize: Typography.scale.xs.fontSize,
  },
  webhookCard: {
    gap: Spacing.xs,
  },
  webhookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  webhookCopy: {
    flex: 1,
    gap: 2,
  },
  webhookLabel: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  webhookUrl: {
    fontSize: Typography.scale.xs.fontSize,
  },
  skeletonList: {
    gap: Spacing.sm,
  },
  errorCard: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  errorCardText: {
    fontSize: Typography.scale.sm.fontSize,
  },
  mappingList: {
    gap: Spacing.sm + 2,
  },
  mappingCard: {
    gap: Spacing.sm + 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardTitleCol: {
    flex: 1,
    gap: 2,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  gatewayName: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.semibold,
    flexShrink: 1,
  },
  walletSub: {
    fontSize: Typography.scale.xs.fontSize,
  },
  switchWrap: {
    justifyContent: 'center',
  },
  balanceBox: {
    padding: Spacing.sm + 2,
    borderRadius: Radii.md,
    borderWidth: 1,
    gap: 6,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  balanceLabel: {
    fontSize: Typography.scale.xs.fontSize,
  },
  notReportedText: {
    fontSize: Typography.scale.xs.fontSize,
    fontStyle: 'italic',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginTop: 2,
  },
  syncTime: {
    fontSize: 11,
    flexShrink: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  actionButton: {
    flex: 1,
  },
  iconAction: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
