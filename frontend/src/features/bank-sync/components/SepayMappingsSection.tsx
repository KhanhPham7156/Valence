import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Landmark,
  Pencil,
  RefreshCw,
  Scale,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney, formatSignedMoney } from '@/lib/money';
import { useToastStore } from '@/stores/toastStore';
import type { Account } from '@/types/domain';
import { bankMappingsApi } from '../api';
import type { BankAccountMapping } from '../types';
import {
  computeBalanceDiscrepancy,
  formatSyncTimestamp,
  invalidateBankSyncQueries,
  maskAccountNumber,
} from '../utils';
import { BankMappingModal } from './BankMappingModal';
import { ReconcileBalanceModal } from './ReconcileBalanceModal';

export interface SepayMappingsSectionProps {
  accounts: readonly Account[];
}

export function SepayMappingsSection({ accounts }: SepayMappingsSectionProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [mappingModalOpen, setMappingModalOpen] = useState(false);
  const [editingMapping, setEditingMapping] =
    useState<BankAccountMapping | null>(null);
  const [reconcileMapping, setReconcileMapping] =
    useState<BankAccountMapping | null>(null);

  const mappingsQuery = useQuery({
    queryKey: ['bank-mappings'],
    queryFn: bankMappingsApi.getMappings,
  });

  const mappings = useMemo(
    () => mappingsQuery.data ?? [],
    [mappingsQuery.data],
  );

  const allowRemoteFetch =
    mappings.length === 0 || mappings.some((item) => item.apiSyncConfigured);

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: boolean }) =>
      bankMappingsApi.updateMapping(id, { autoSyncEnabled: enabled }),
    onMutate: ({ id }) => {
      setTogglingId(id);
    },
    onSuccess: async (updated) => {
      await invalidateBankSyncQueries(queryClient);
      showToast({
        message: updated.autoSyncEnabled
          ? t('accounts.autoSyncEnabled', { name: updated.accountName })
          : t('accounts.autoSyncPaused', { name: updated.accountName }),
        variant: 'info',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(error, t('accounts.autoSyncError')),
        variant: 'error',
      });
    },
    onSettled: () => {
      setTogglingId(null);
    },
  });

  const syncMutation = useMutation({
    mutationFn: (id: number) => bankMappingsApi.syncMapping(id),
    onMutate: (id) => {
      setSyncingId(id);
    },
    onSuccess: async (res) => {
      await invalidateBankSyncQueries(queryClient);
      showToast({
        message: t('accounts.syncSuccess', {
          imported: res.importedCount,
          matched: res.matchedExistingCount,
          skipped: res.skippedCount,
        }),
        variant: 'success',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(error, t('accounts.syncError')),
        variant: 'error',
      });
    },
    onSettled: () => {
      setSyncingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => bankMappingsApi.deleteMapping(id),
    onSuccess: async () => {
      await invalidateBankSyncQueries(queryClient);
      setConfirmDeleteId(null);
      showToast({
        message: t('bankSync.mappingRemoved'),
        variant: 'info',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(error, t('bankSync.deleteMappingError')),
        variant: 'error',
      });
    },
  });

  const toggleReveal = (id: number) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (mappingsQuery.isLoading) {
    return null;
  }

  if (!mappingsQuery.isError && mappings.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={t('bankSync.linkedAccountsAria')}
      className="space-y-4"
    >
      {/* Mapping List */}
      {mappingsQuery.isError ? (
        <EmptyState
          variant="error"
          title={t('bankSync.errorTitle')}
          description={t('bankSync.errorDesc')}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => mappingsQuery.refetch()}
            >
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {mappings.map((mapping) => {
            const currency = mapping.accountCurrencyCode || 'VND';
            const isRevealed = Boolean(revealedIds[mapping.id]);
            const displayedNumber = isRevealed
              ? mapping.accountNumber
              : maskAccountNumber(mapping.accountNumber);
            const discrepancyInfo = computeBalanceDiscrepancy(
              mapping.lastReportedBalance,
              mapping.accountCurrentBalance,
            );
            const isDeletingThis = confirmDeleteId === mapping.id;
            const isSyncingThis = syncingId === mapping.id;
            const isTogglingThis = togglingId === mapping.id;

            return (
              <Card key={mapping.id} className="flex flex-col gap-4 p-4">
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-base font-semibold text-card-foreground">
                        {mapping.accountName}
                      </h3>
                      {mapping.gateway && (
                        <Badge variant="muted" icon={<Landmark />}>
                          {mapping.gateway}
                        </Badge>
                      )}
                      {discrepancyInfo ? (
                        discrepancyInfo.hasDiscrepancy ? (
                          <Badge variant="warning" icon={<AlertTriangle />}>
                            {t('accounts.deltaBadge', {
                              amount: formatSignedMoney(
                                discrepancyInfo.discrepancy,
                                currency,
                              ),
                            })}
                          </Badge>
                        ) : (
                          <Badge variant="income" icon={<CheckCircle2 />}>
                            {t('accounts.inSync')}
                          </Badge>
                        )
                      ) : (
                        <Badge variant="muted">{t('accounts.noSepayBalance')}</Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="mono-num font-medium text-foreground">
                        {displayedNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleReveal(mapping.id)}
                        aria-label={
                          isRevealed
                            ? t('accounts.hideAccountNumber')
                            : t('accounts.showAccountNumber')
                        }
                        className="inline-flex items-center gap-1 rounded-sm text-xs text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {isRevealed ? (
                          <EyeOff className="size-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="size-3.5" aria-hidden="true" />
                        )}
                        <span>{isRevealed ? t('common.hide') : t('common.show')}</span>
                      </button>
                      {mapping.subAccount && (
                        <span className="mono-num">
                          · VA: {mapping.subAccount}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Auto-Sync Toggle */}
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {t('accounts.autoSync')}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={mapping.autoSyncEnabled}
                      aria-label={t('accounts.toggleAutoSyncAria', { name: mapping.accountName })}
                      disabled={isTogglingThis}
                      onClick={() =>
                        toggleMutation.mutate({
                          id: mapping.id,
                          enabled: !mapping.autoSyncEnabled,
                        })
                      }
                      className={cn(
                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors duration-180 ease-out',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        'disabled:cursor-not-allowed disabled:opacity-60',
                        mapping.autoSyncEnabled ? 'bg-accent' : 'bg-muted',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'inline-block size-4.5 rounded-full bg-card shadow-sm transition-transform duration-180 ease-out',
                          mapping.autoSyncEnabled
                            ? 'translate-x-5.5'
                            : 'translate-x-0.5',
                        )}
                      />
                    </button>
                  </div>
                </div>

                {/* Balances & Metadata */}
                <div className="grid grid-cols-1 gap-3 rounded-md border border-border bg-muted/20 p-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t('bankSync.valenceBalance')}
                    </p>
                    <p className="mono-num mt-0.5 text-sm font-semibold text-foreground">
                      {formatMoney(mapping.accountCurrentBalance, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t('bankSync.sepayReportedBalance')}
                    </p>
                    <p className="mono-num mt-0.5 text-sm font-semibold text-foreground">
                      {mapping.lastReportedBalance !== null
                        ? formatMoney(mapping.lastReportedBalance, currency)
                        : t('accounts.notReported')}
                    </p>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs text-muted-foreground">
                    <span>
                      {t('bankSync.lastSynced', {
                        time: formatSyncTimestamp(mapping.lastSyncedAt),
                      })}
                    </span>
                    {!mapping.apiSyncConfigured && (
                      <span>{t('bankSync.webhookModeHint')}</span>
                    )}
                  </div>
                </div>

                {/* Delete Confirmation */}
                {isDeletingThis && (
                  <div
                    role="alertdialog"
                    aria-label={t('bankSync.removeMappingTitle')}
                    className="flex flex-col gap-3 rounded-md border border-destructive/40 bg-expense-subtle p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2 text-xs text-foreground">
                      <AlertTriangle
                        className="mt-0.5 size-4 shrink-0 text-expense"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold">
                          {t('bankSync.removeMappingTitle')}
                        </p>
                        <p className="text-muted-foreground">
                          {t('bankSync.removeMappingDesc')}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={deleteMutation.isPending}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        {t('common.cancel')}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        loading={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(mapping.id)}
                      >
                        {t('bankSync.confirmRemove')}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {mapping.apiSyncConfigured ? (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isSyncingThis}
                        leftIcon={<RefreshCw className="size-3.5" />}
                        onClick={() => syncMutation.mutate(mapping.id)}
                      >
                        {t('accounts.syncNow')}
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled
                        title={t('bankSync.syncDisabledTitle')}
                        leftIcon={<RefreshCw className="size-3.5" />}
                      >
                        {t('accounts.syncNow')}
                      </Button>
                    )}

                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Scale className="size-3.5" />}
                      onClick={() => setReconcileMapping(mapping)}
                    >
                      {t('bankSync.reconcileBalance')}
                    </Button>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Pencil className="size-3.5" />}
                      aria-label={t('accounts.editAria', { name: mapping.accountName })}
                      onClick={() => {
                        setEditingMapping(mapping);
                        setMappingModalOpen(true);
                      }}
                    >
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Trash2 className="size-3.5 text-expense" />}
                      aria-label={t('common.delete')}
                      onClick={() => setConfirmDeleteId(mapping.id)}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <BankMappingModal
        open={mappingModalOpen}
        mapping={editingMapping}
        accounts={accounts}
        existingMappings={mappings}
        allowRemoteFetch={allowRemoteFetch}
        onClose={() => {
          setMappingModalOpen(false);
          setEditingMapping(null);
        }}
      />

      <ReconcileBalanceModal
        open={reconcileMapping !== null}
        mapping={reconcileMapping}
        onClose={() => setReconcileMapping(null)}
      />
    </section>
  );
}
