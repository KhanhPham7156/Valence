import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Landmark,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { cn } from '@/lib/cn';
import { formatMoney, formatSignedMoney } from '@/lib/money';
import { useToastStore } from '@/stores/toastStore';
import type { Account } from '@/types/domain';
import { bankMappingsApi } from '../api';
import type { BankAccountMapping } from '../types';
import {
  buildWebhookUrl,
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
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const [copiedWebhook, setCopiedWebhook] = useState(false);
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

  const webhookUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    return buildWebhookUrl(import.meta.env.VITE_API_BASE_URL, origin);
  }, []);

  const handleCopyWebhookUrl = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(webhookUrl);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopiedWebhook(true);
      showToast({
        message: 'SePay webhook URL copied to clipboard',
        variant: 'success',
      });
      setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      showToast({
        message: 'Could not copy automatically. Please select and copy the URL.',
        variant: 'warning',
      });
    }
  };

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
          ? `Auto-sync enabled for ${updated.accountName}`
          : `Auto-sync paused for ${updated.accountName}`,
        variant: 'info',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(
          error,
          'Could not update auto-sync setting.',
        ),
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
        message: `Sync complete: ${res.importedCount} imported, ${res.matchedExistingCount} matched, ${res.skippedCount} skipped.`,
        variant: 'success',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(
          error,
          'Manual SePay sync failed. Check your SEPAY_API_TOKEN or try again.',
        ),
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
        message: 'Bank mapping removed. Existing transactions remain preserved.',
        variant: 'info',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(
          error,
          'Could not delete bank mapping.',
        ),
        variant: 'error',
      });
    },
  });

  const toggleReveal = (id: number) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section
      aria-labelledby="sepay-bank-sync-heading"
      className="space-y-4 border-t border-border pt-6"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2
              id="sepay-bank-sync-heading"
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              Bank Sync (SePay)
            </h2>
            <Badge variant="transfer" icon={<Link2 />}>
              Webhook &amp; API v2
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Automatically import real bank transfers from SePay webhooks into your Valence accounts and reconcile balances.
          </p>
        </div>

        <Button
          variant="secondary"
          size="md"
          leftIcon={<Plus className="size-4" />}
          disabled={accounts.length === 0}
          onClick={() => {
            setEditingMapping(null);
            setMappingModalOpen(true);
          }}
          className="self-start sm:self-auto"
        >
          Link Bank Account
        </Button>
      </div>

      {/* Webhook URL Setup Card */}
      <Card className="border-border bg-muted/20 p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              SePay Webhook Endpoint
            </p>
            <p className="text-xs text-muted-foreground">
              Add this URL in <span className="font-medium text-foreground">my.sepay.vn → Webhooks</span> with{' '}
              <span className="font-medium text-foreground">HMAC-SHA256</span> (or API Key), events{' '}
              <span className="font-medium text-foreground">All</span> (Money In &amp; Out), and keep{' '}
              <span className="font-medium text-foreground">Use for payment verification</span> OFF.
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              copiedWebhook ? (
                <Check className="size-3.5 text-income" />
              ) : (
                <Copy className="size-3.5" />
              )
            }
            onClick={handleCopyWebhookUrl}
            className="shrink-0 self-start sm:self-center"
          >
            {copiedWebhook ? 'Copied' : 'Copy Webhook URL'}
          </Button>
        </div>

        <div className="overflow-x-auto rounded-md border border-border bg-card px-3 py-2">
          <code className="mono-num text-xs text-foreground select-all whitespace-nowrap">
            {webhookUrl}
          </code>
        </div>
      </Card>

      {/* Mapping List */}
      {mappingsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : mappingsQuery.isError ? (
        <EmptyState
          variant="error"
          title="Could not load bank sync mappings"
          description="We couldn't retrieve your SePay bank mappings right now."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => mappingsQuery.refetch()}
            >
              Retry
            </Button>
          }
        />
      ) : mappings.length === 0 ? (
        <EmptyState
          icon={<Landmark className="size-6" />}
          title="No bank accounts linked to SePay"
          description="Link one of your Valence accounts to a bank account number to start receiving real-time SePay transfers."
          action={
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="size-4" />}
              disabled={accounts.length === 0}
              onClick={() => {
                setEditingMapping(null);
                setMappingModalOpen(true);
              }}
            >
              Link Bank Account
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
                            Delta:{' '}
                            {formatSignedMoney(
                              discrepancyInfo.discrepancy,
                              currency,
                            )}
                          </Badge>
                        ) : (
                          <Badge variant="income" icon={<CheckCircle2 />}>
                            In Sync
                          </Badge>
                        )
                      ) : (
                        <Badge variant="muted">No SePay balance</Badge>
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
                            ? 'Hide full account number'
                            : 'Show full account number'
                        }
                        className="inline-flex items-center gap-1 rounded-sm text-xs text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {isRevealed ? (
                          <EyeOff className="size-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="size-3.5" aria-hidden="true" />
                        )}
                        <span>{isRevealed ? 'Hide' : 'Show'}</span>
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
                      Auto-sync
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={mapping.autoSyncEnabled}
                      aria-label={`Toggle auto-sync for ${mapping.accountName}`}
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
                      Valence Balance
                    </p>
                    <p className="mono-num mt-0.5 text-sm font-semibold text-foreground">
                      {formatMoney(mapping.accountCurrentBalance, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      SePay Reported Balance
                    </p>
                    <p className="mono-num mt-0.5 text-sm font-semibold text-foreground">
                      {mapping.lastReportedBalance !== null
                        ? formatMoney(mapping.lastReportedBalance, currency)
                        : 'Not reported'}
                    </p>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs text-muted-foreground">
                    <span>
                      Last synced: {formatSyncTimestamp(mapping.lastSyncedAt)}
                    </span>
                    {!mapping.apiSyncConfigured && (
                      <span>Webhook mode (API v2 token not set)</span>
                    )}
                  </div>
                </div>

                {/* Delete Confirmation */}
                {isDeletingThis && (
                  <div
                    role="alertdialog"
                    aria-label={`Confirm removal of mapping for ${mapping.accountName}`}
                    className="flex flex-col gap-3 rounded-md border border-destructive/40 bg-expense-subtle p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2 text-xs text-foreground">
                      <AlertTriangle
                        className="mt-0.5 size-4 shrink-0 text-expense"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold">
                          Remove this bank mapping?
                        </p>
                        <p className="text-muted-foreground">
                          New SePay transfers will no longer sync here, but all existing imported transactions remain preserved.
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
                        Cancel
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        loading={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(mapping.id)}
                      >
                        Confirm Remove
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
                        Sync Now
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled
                        title="Set SEPAY_API_TOKEN on the server to enable manual API v2 sync"
                        leftIcon={<RefreshCw className="size-3.5" />}
                      >
                        Sync Now
                      </Button>
                    )}

                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Scale className="size-3.5" />}
                      onClick={() => setReconcileMapping(mapping)}
                    >
                      Reconcile Balance
                    </Button>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Pencil className="size-3.5" />}
                      aria-label={`Edit mapping for ${mapping.accountName}`}
                      onClick={() => {
                        setEditingMapping(mapping);
                        setMappingModalOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Trash2 className="size-3.5 text-expense" />}
                      aria-label={`Delete mapping for ${mapping.accountName}`}
                      onClick={() => setConfirmDeleteId(mapping.id)}
                    >
                      Delete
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
