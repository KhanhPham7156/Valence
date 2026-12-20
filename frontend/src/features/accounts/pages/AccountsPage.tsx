import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { bankMappingsApi } from '@/features/bank-sync/api';
import { ReconcileBalanceModal } from '@/features/bank-sync/components/ReconcileBalanceModal';
import type { BankAccountMapping } from '@/features/bank-sync/types';
import {
  computeBalanceDiscrepancy,
  formatSyncTimestamp,
  invalidateBankSyncQueries,
  maskAccountNumber,
} from '@/features/bank-sync/utils';
import { cn } from '@/lib/cn';
import { formatMoney, formatSignedMoney, toDecimal } from '@/lib/money';
import { useTranslation, type TranslationKey } from '@/i18n';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import type { Account, AccountType } from '@/types/domain';
import { accountsApi } from '../api/accountsApi';
import { AccountDetailDrawer } from '../components/AccountDetailDrawer';
import { AccountModal } from '../components/AccountModal';
import {
  ACCOUNT_TYPES,
  computeBalancesByCurrency,
  groupAccountsByType,
} from '../utils/accountUtils';

const ACCOUNT_TYPE_LABEL_KEYS: Record<AccountType, TranslationKey> = {
  CASH: 'accountType.CASH',
  BANK: 'accountType.BANK',
  E_WALLET: 'accountType.E_WALLET',
  CREDIT_CARD: 'accountType.CREDIT_CARD',
};

type TypeFilter = 'ALL' | AccountType;

function AccountTypeIcon({
  type,
  className = 'size-4',
}: {
  type: AccountType;
  className?: string;
}) {
  switch (type) {
    case 'CASH':
      return <Banknote className={className} />;
    case 'BANK':
      return <Landmark className={className} />;
    case 'E_WALLET':
      return <Smartphone className={className} />;
    case 'CREDIT_CARD':
      return <CreditCard className={className} />;
  }
}

interface AccountCardItemProps {
  account: Account;
  mapping: BankAccountMapping | null;
  defaultCurrency: string;
  isRevealed: boolean;
  isSyncing: boolean;
  isToggling: boolean;
  onSelect: (account: Account) => void;
  onEdit: (account: Account) => void;
  onToggleReveal: (mappingId: number) => void;
  onToggleAutoSync: (mapping: BankAccountMapping) => void;
  onSync: (mapping: BankAccountMapping) => void;
  onReconcile: (mapping: BankAccountMapping) => void;
}

function AccountCardItem({
  account,
  mapping,
  defaultCurrency,
  isRevealed,
  isSyncing,
  isToggling,
  onSelect,
  onEdit,
  onToggleReveal,
  onToggleAutoSync,
  onSync,
  onReconcile,
}: AccountCardItemProps) {
  const { t } = useTranslation();
  const balance = toDecimal(account.currentBalance);
  const currency = account.currencyCode || defaultCurrency;
  const discrepancyInfo = mapping
    ? computeBalanceDiscrepancy(
        mapping.lastReportedBalance,
        account.currentBalance,
      )
    : null;

  return (
    <Card
      className={cn(
        'flex flex-col justify-between gap-4 p-4',
        !account.isActive && 'opacity-75',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {account.color && (
            <span
              className="inline-block size-2.5 shrink-0 rounded-full border border-border"
              style={{ backgroundColor: account.color }}
              aria-hidden="true"
            />
          )}
          <Badge variant="muted" icon={<AccountTypeIcon type={account.type} />}>
            {t(ACCOUNT_TYPE_LABEL_KEYS[account.type])}
          </Badge>
          {mapping?.gateway && (
            <Badge variant="muted" icon={<Landmark />}>
              {mapping.gateway}
            </Badge>
          )}
          {mapping &&
            (discrepancyInfo ? (
              discrepancyInfo.hasDiscrepancy ? (
                <Badge variant="warning" icon={<AlertTriangle />}>
                  {t('accounts.deltaBadge', {
                    amount: formatSignedMoney(discrepancyInfo.discrepancy, currency),
                  })}
                </Badge>
              ) : (
                <Badge variant="income" icon={<CheckCircle2 />}>
                  {t('accounts.inSync')}
                </Badge>
              )
            ) : (
              <Badge variant="muted">{t('accounts.noSepayBalance')}</Badge>
            ))}
          {!account.isActive && <Badge variant="warning">{t('common.inactive')}</Badge>}
        </div>

        <Button
          variant="ghost"
          size="icon"
          aria-label={t('accounts.editAria', { name: account.name })}
          onClick={() => onEdit(account)}
          className="-mr-1.5 -mt-1.5 shrink-0"
        >
          <Pencil className="size-4" />
        </Button>
      </div>

      <button
        type="button"
        onClick={() => onSelect(account)}
        className="group flex w-full items-end justify-between gap-3 rounded-sm text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <div className="min-w-0 space-y-1">
          <h3 className="truncate text-base font-semibold text-card-foreground group-hover:text-accent">
            {account.name}
          </h3>
          <p
            className={cn(
              'mono-num text-xl font-bold tracking-tight',
              balance.isNegative() ? 'text-expense' : 'text-foreground',
            )}
          >
            {formatMoney(balance, currency)}
          </p>
          <p className="mono-num text-xs text-muted-foreground">
            {t('accounts.initialBalanceShort', {
              amount: formatMoney(account.initialBalance, currency),
              currency,
            })}
          </p>
        </div>

        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-180 group-hover:translate-x-0.5 group-hover:text-accent"
          aria-hidden="true"
        />
      </button>

      {mapping && (
        <div className="space-y-3 border-t border-border pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
              <span className="mono-num font-medium text-foreground">
                {isRevealed
                  ? mapping.accountNumber
                  : maskAccountNumber(mapping.accountNumber)}
              </span>
              <button
                type="button"
                onClick={() => onToggleReveal(mapping.id)}
                aria-label={
                  isRevealed
                    ? t('accounts.hideAccountNumber')
                    : t('accounts.showAccountNumber')
                }
                className="inline-flex items-center gap-1 rounded-sm text-xs text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {isRevealed ? (
                  <EyeOff className="size-3.5" />
                ) : (
                  <Eye className="size-3.5" />
                )}
                <span>{isRevealed ? t('common.hide') : t('common.show')}</span>
              </button>
              {mapping.subAccount && (
                <span className="mono-num text-muted-foreground">
                  VA: {mapping.subAccount}
                </span>
              )}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={mapping.autoSyncEnabled}
              aria-label={t('accounts.toggleAutoSyncAria', { name: account.name })}
              disabled={isToggling}
              onClick={() => onToggleAutoSync(mapping)}
              className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span>{t('accounts.autoSync')}</span>
              <span
                aria-hidden="true"
                className={cn(
                  'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors',
                  mapping.autoSyncEnabled
                    ? 'border-accent bg-accent'
                    : 'border-border bg-muted',
                )}
              >
                <span
                  className={cn(
                    'inline-block size-3.5 rounded-full bg-white transition-transform',
                    mapping.autoSyncEnabled
                      ? 'translate-x-4'
                      : 'translate-x-0.5',
                  )}
                />
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              {t('accounts.sepayLabel')}{' '}
              <span className="mono-num font-medium text-foreground">
                {mapping.lastReportedBalance !== null &&
                mapping.lastReportedBalance !== undefined
                  ? formatMoney(mapping.lastReportedBalance, currency)
                  : t('accounts.notReported')}
              </span>
            </span>
            <span>
              {t('accounts.syncedLabel', {
                time: formatSyncTimestamp(mapping.lastSyncedAt),
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mapping.apiSyncConfigured ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<RefreshCw className="size-3.5" />}
                loading={isSyncing}
                onClick={() => onSync(mapping)}
              >
                {t('accounts.syncNow')}
              </Button>
            ) : (
              <Badge variant="muted">{t('accounts.webhookMode')}</Badge>
            )}
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Scale className="size-3.5" />}
              onClick={() => onReconcile(mapping)}
            >
              {t('accounts.reconcile')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

export function AccountsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const user = useAuthStore((state) => state.user);
  const defaultCurrency = user?.defaultCurrency ?? user?.currency ?? 'VND';

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [drawerAccount, setDrawerAccount] = useState<Account | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [reconcileMapping, setReconcileMapping] =
    useState<BankAccountMapping | null>(null);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.getAccounts,
  });

  const mappingsQuery = useQuery({
    queryKey: ['bank-mappings'],
    queryFn: bankMappingsApi.getMappings,
  });

  const accounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );

  const mappingsByAccountId = useMemo(() => {
    const map = new Map<number, BankAccountMapping>();
    for (const item of mappingsQuery.data ?? []) {
      map.set(item.accountId, item);
    }
    return map;
  }, [mappingsQuery.data]);

  const toggleAutoSyncMutation = useMutation({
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
    onSuccess: async (result) => {
      await invalidateBankSyncQueries(queryClient);
      showToast({
        message: t('accounts.syncSuccess', {
          imported: result.importedCount,
          matched: result.matchedExistingCount,
          skipped: result.skippedCount,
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

  const handleToggleReveal = (mappingId: number) => {
    setRevealedIds((prev) => ({ ...prev, [mappingId]: !prev[mappingId] }));
  };

  const currencySummaries = useMemo(
    () => computeBalancesByCurrency(accounts, defaultCurrency),
    [accounts, defaultCurrency],
  );

  const groupedAccounts = useMemo(
    () => groupAccountsByType(accounts),
    [accounts],
  );

  const visibleTypes = useMemo<AccountType[]>(() => {
    if (typeFilter !== 'ALL') {
      return groupedAccounts[typeFilter].length > 0 ? [typeFilter] : [];
    }
    return ACCOUNT_TYPES.filter((type) => groupedAccounts[type].length > 0);
  }, [typeFilter, groupedAccounts]);

  const activeCount = accounts.filter((a) => a.isActive).length;

  const handleOpenCreate = () => {
    setEditingAccount(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (account: Account) => {
    setEditingAccount(account);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t('accounts.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('accounts.subtitle')}
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          leftIcon={<Plus className="size-4" />}
          onClick={handleOpenCreate}
          className="self-start sm:self-auto"
        >
          {t('accounts.addAccount')}
        </Button>
      </div>

      {/* Net Worth Summary */}
      {!accountsQuery.isLoading && !accountsQuery.isError && accounts.length > 0 && (
        <Card className="border-border">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-transfer-subtle text-transfer"
                aria-hidden="true"
              >
                <Wallet className="size-5" />
              </span>
              <div>
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {t('accounts.totalNetWorthActive')}
                </p>
                {currencySummaries.length === 0 ? (
                  <p className="mono-num mt-1 text-2xl font-bold text-foreground">
                    {formatMoney(0, defaultCurrency)}
                  </p>
                ) : (
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-5 gap-y-1">
                    {currencySummaries.map((summary) => (
                      <div key={summary.currencyCode} className="flex items-baseline gap-2">
                        <span
                          className={cn(
                            'mono-num text-2xl font-bold tracking-tight',
                            summary.totalBalance.isNegative()
                              ? 'text-expense'
                              : 'text-foreground',
                          )}
                        >
                          {formatMoney(summary.totalBalance, summary.currencyCode)}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          {t(
                            summary.accountCount === 1
                              ? 'accounts.accountCountSingular'
                              : 'accounts.accountCountPlural',
                            { count: summary.accountCount },
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="income">
                {t('accounts.activeCount', { count: activeCount })}
              </Badge>
              {accounts.length - activeCount > 0 && (
                <Badge variant="warning">
                  {t('accounts.inactiveCount', { count: accounts.length - activeCount })}
                </Badge>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Type Filter Bar */}
      <div
        role="group"
        aria-label={t('accounts.filterAria')}
        className="flex flex-wrap items-center gap-2"
      >
        <Button
          variant={typeFilter === 'ALL' ? 'primary' : 'secondary'}
          size="sm"
          aria-pressed={typeFilter === 'ALL'}
          onClick={() => setTypeFilter('ALL')}
        >
          {t('common.all')} ({accounts.length})
        </Button>

        {ACCOUNT_TYPES.map((type) => {
          const count = groupedAccounts[type].length;
          const active = typeFilter === type;
          return (
            <Button
              key={type}
              variant={active ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={active}
              leftIcon={<AccountTypeIcon type={type} className="size-3.5" />}
              onClick={() => setTypeFilter(type)}
            >
              {t(ACCOUNT_TYPE_LABEL_KEYS[type])} ({count})
            </Button>
          );
        })}
      </div>

      {/* Main Content */}
      {accountsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : accountsQuery.isError ? (
        <EmptyState
          variant="error"
          title={t('accounts.errorTitle')}
          description={t('accounts.errorDesc')}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => accountsQuery.refetch()}
            >
              {t('common.retry')}
            </Button>
          }
        />
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="size-6" />}
          title={t('accounts.emptyTitle')}
          description={t('accounts.emptyDesc')}
          action={
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="size-4" />}
              onClick={handleOpenCreate}
            >
              {t('accounts.addAccount')}
            </Button>
          }
        />
      ) : visibleTypes.length === 0 ? (
        <EmptyState
          title={t('accounts.emptyTypeTitle', {
            type: t(ACCOUNT_TYPE_LABEL_KEYS[typeFilter as AccountType]),
          })}
          description={t('accounts.emptyTypeDesc')}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setTypeFilter('ALL')}
            >
              {t('accounts.showAllAccounts')}
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {visibleTypes.map((type) => {
            const group = groupedAccounts[type];
            return (
              <section
                key={type}
                aria-labelledby={`account-group-${type}`}
                className="space-y-3"
              >
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground" aria-hidden="true">
                    <AccountTypeIcon type={type} className="size-4" />
                  </span>
                  <h2
                    id={`account-group-${type}`}
                    className="text-sm font-semibold tracking-wide text-foreground uppercase"
                  >
                    {t(ACCOUNT_TYPE_LABEL_KEYS[type])}
                  </h2>
                  <span className="mono-num text-xs text-muted-foreground">
                    ({group.length})
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map((account) => {
                    const mapping = mappingsByAccountId.get(account.id) ?? null;
                    return (
                      <AccountCardItem
                        key={account.id}
                        account={account}
                        mapping={mapping}
                        defaultCurrency={defaultCurrency}
                        isRevealed={
                          mapping ? Boolean(revealedIds[mapping.id]) : false
                        }
                        isSyncing={
                          mapping ? syncingId === mapping.id : false
                        }
                        isToggling={
                          mapping ? togglingId === mapping.id : false
                        }
                        onSelect={(acc) => setDrawerAccount(acc)}
                        onEdit={handleOpenEdit}
                        onToggleReveal={handleToggleReveal}
                        onToggleAutoSync={(item) =>
                          toggleAutoSyncMutation.mutate({
                            id: item.id,
                            enabled: !item.autoSyncEnabled,
                          })
                        }
                        onSync={(item) => syncMutation.mutate(item.id)}
                        onReconcile={(item) => setReconcileMapping(item)}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Reconcile Balance Modal */}
      <ReconcileBalanceModal
        open={reconcileMapping !== null}
        mapping={reconcileMapping}
        onClose={() => setReconcileMapping(null)}
      />

      {/* Detail Drawer */}
      <AccountDetailDrawer
        open={drawerAccount !== null}
        accountId={drawerAccount?.id ?? null}
        initialAccount={drawerAccount}
        onClose={() => setDrawerAccount(null)}
        onEdit={(acc) => handleOpenEdit(acc)}
      />

      {/* Create / Edit / Delete Modal */}
      <AccountModal
        open={modalOpen}
        account={editingAccount}
        onClose={() => {
          setModalOpen(false);
          setEditingAccount(null);
        }}
        onSaved={(saved) => {
          if (drawerAccount && drawerAccount.id === saved.id) {
            setDrawerAccount(saved);
          }
        }}
        onDeleted={(deletedId) => {
          if (drawerAccount && drawerAccount.id === deletedId) {
            setDrawerAccount(null);
          }
        }}
      />
    </div>
  );
}
