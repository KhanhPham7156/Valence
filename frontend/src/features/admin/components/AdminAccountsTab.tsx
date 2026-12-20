import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArchiveX,
  CheckCircle2,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  SkeletonTableRows,
} from '@/components/ui';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatMoney } from '@/lib/money';
import { useToastStore } from '@/stores/toastStore';
import type { AccountType, AdminAccount } from '@/types/domain';
import { adminApi } from '../api/adminApi';

const ACCOUNT_TYPE_LABEL_KEYS: Record<AccountType, TranslationKey> = {
  CASH: 'accountType.CASH',
  BANK: 'accountType.BANK',
  E_WALLET: 'accountType.E_WALLET',
  CREDIT_CARD: 'accountType.CREDIT_CARD',
};

function isHttpStatus(error: unknown, status: number): boolean {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { status?: number } }).response;
    return response?.status === status;
  }
  return false;
}

export function AdminAccountsTab() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const [userIdInput, setUserIdInput] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<AdminAccount | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const trimmedUserId = userIdInput.trim();
  const isUserIdFormatValid =
    trimmedUserId === '' || (/^\d+$/.test(trimmedUserId) && Number(trimmedUserId) > 0);
  const parsedUserId =
    trimmedUserId !== '' && isUserIdFormatValid ? Number(trimmedUserId) : undefined;

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: adminApi.getUsers,
  });

  const queryParams = useMemo(
    () => ({
      userId: parsedUserId,
      includeDeleted,
    }),
    [parsedUserId, includeDeleted],
  );

  const accountsQuery = useQuery({
    queryKey: ['admin', 'accounts', queryParams],
    queryFn: () => adminApi.getAccounts(queryParams),
    enabled: isUserIdFormatValid,
    retry: (failureCount, error) => !isHttpStatus(error, 404) && failureCount < 2,
  });

  const restoreMutation = useMutation({
    mutationFn: async (accountId: number) => {
      await adminApi.restoreAccount(accountId);
      return accountId;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
      ]);
      const restoredName = restoreTarget?.name ?? 'Account';
      setRestoreTarget(null);
      setRestoreError(null);
      showToast({
        message: t('admin.accountRestoredToast', { name: restoredName }),
        variant: 'success',
      });
    },
    onError: (error) => {
      setRestoreError(
        extractApiErrorMessage(error, t('admin.accountRestoreError')),
      );
    },
  });

  const userSelectValue = useMemo(() => {
    if (!parsedUserId || !usersQuery.data) return '';
    return usersQuery.data.some((user) => user.id === parsedUserId)
      ? String(parsedUserId)
      : '';
  }, [parsedUserId, usersQuery.data]);

  const userLookup = useMemo(() => {
    const map = new Map<number, string>();
    for (const user of usersQuery.data ?? []) {
      map.set(user.id, user.username);
    }
    return map;
  }, [usersQuery.data]);

  const accounts = accountsQuery.data ?? [];
  const is404 = accountsQuery.isError && isHttpStatus(accountsQuery.error, 404);

  const clearFilters = () => {
    setUserIdInput('');
    setIncludeDeleted(false);
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <Select
              label={t('admin.filterByUser')}
              value={userSelectValue}
              onChange={(event) => setUserIdInput(event.target.value)}
              options={[
                { value: '', label: t('admin.allUsersOption') },
                ...(usersQuery.data ?? []).map((user) => ({
                  value: String(user.id),
                  label: `${user.username} (#${user.id})`,
                })),
              ]}
            />
            <Input
              label={t('admin.filterByUserId')}
              inputMode="numeric"
              placeholder="e.g. 12"
              className="mono-num"
              value={userIdInput}
              onChange={(event) => setUserIdInput(event.target.value)}
              error={
                !isUserIdFormatValid
                  ? t('admin.invalidUserIdError')
                  : undefined
              }
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-11 sm:min-h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground select-none">
              <input
                type="checkbox"
                checked={includeDeleted}
                onChange={(event) => setIncludeDeleted(event.target.checked)}
                className="size-4 accent-accent cursor-pointer"
              />
              <span>{t('admin.includeDeletedAccounts')}</span>
            </label>

            {(trimmedUserId !== '' || includeDeleted) && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {t('common.reset')}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {!isUserIdFormatValid ? (
        <EmptyState
          variant="error"
          title={t('admin.invalidUserIdTitle')}
          description={t('admin.invalidUserIdDesc')}
          action={
            <Button variant="secondary" onClick={() => setUserIdInput('')}>
              {t('admin.clearUserId')}
            </Button>
          }
        />
      ) : accountsQuery.isLoading ? (
        <SkeletonTableRows rows={5} columns={7} />
      ) : accountsQuery.isError ? (
        <EmptyState
          variant="error"
          title={
            is404 ? t('admin.userNotFoundTitle') : t('admin.accountsErrorTitle')
          }
          description={extractApiErrorMessage(
            accountsQuery.error,
            is404
              ? t('admin.userNotFoundDesc', { id: parsedUserId ?? '' })
              : t('admin.accountsErrorDesc'),
          )}
          action={
            <Button onClick={() => void accountsQuery.refetch()}>
              {t('common.retry')}
            </Button>
          }
          secondaryAction={
            parsedUserId !== undefined ? (
              <Button variant="secondary" onClick={clearFilters}>
                {t('admin.clearFilter')}
              </Button>
            ) : undefined
          }
        />
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="size-6" />}
          title={t('admin.noAccountsFound')}
          description={
            includeDeleted
              ? t('admin.noAccountsDeletedDesc')
              : t('admin.noAccountsActiveDesc')
          }
          action={
            !includeDeleted ? (
              <Button
                variant="secondary"
                onClick={() => setIncludeDeleted(true)}
              >
                {t('admin.includeDeletedAccounts')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-md border border-border bg-card sm:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                {t('admin.tabAccounts')}
              </caption>
              <thead className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    ID
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('common.account')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.ownerCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('common.type')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    {t('accounts.currentBalance')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    {t('accounts.initialBalance')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('common.status')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {accounts.map((account) => {
                  const ownerName = userLookup.get(account.userId);
                  return (
                    <tr
                      key={account.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-4 py-3 font-medium text-muted-foreground mono-num">
                        #{account.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">
                          {account.name}
                        </div>
                        <div className="text-xs text-muted-foreground mono-num">
                          {account.currencyCode}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground mono-num">
                          #{account.userId}
                        </span>
                        {ownerName && <div>@{ownerName}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="transfer">
                          {t(ACCOUNT_TYPE_LABEL_KEYS[account.type])}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-foreground mono-num">
                        {formatMoney(account.currentBalance, account.currencyCode)}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground mono-num">
                        {formatMoney(account.initialBalance, account.currencyCode)}
                      </td>
                      <td className="px-4 py-3">
                        {account.isActive ? (
                          <Badge variant="income" icon={<CheckCircle2 />}>
                            {t('common.active')}
                          </Badge>
                        ) : (
                          <Badge variant="expense" icon={<ArchiveX />}>
                            {t('common.deleted')}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!account.isActive ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<RotateCcw className="size-3.5" />}
                            onClick={() => {
                              setRestoreError(null);
                              setRestoreTarget(account);
                            }}
                          >
                            {t('common.restore')}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards (<640px) */}
          <div className="space-y-3 sm:hidden">
            {accounts.map((account) => {
              const ownerName = userLookup.get(account.userId);
              return (
                <Card key={account.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground mono-num">
                          #{account.id}
                        </span>
                        <span className="truncate font-semibold text-foreground">
                          {account.name}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mono-num">
                        #{account.userId}
                        {ownerName ? ` (@${ownerName})` : ''}
                      </p>
                    </div>
                    {account.isActive ? (
                      <Badge variant="income" icon={<CheckCircle2 />}>
                        {t('common.active')}
                      </Badge>
                    ) : (
                      <Badge variant="expense" icon={<ArchiveX />}>
                        {t('common.deleted')}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                    <Badge variant="transfer">
                      {t(ACCOUNT_TYPE_LABEL_KEYS[account.type])}
                    </Badge>
                    <div className="text-right">
                      <div className="text-sm font-semibold text-foreground mono-num">
                        {formatMoney(account.currentBalance, account.currencyCode)}
                      </div>
                      <div className="text-xs text-muted-foreground mono-num">
                        {t('accounts.initialBalance')}:{' '}
                        {formatMoney(account.initialBalance, account.currencyCode)}
                      </div>
                    </div>
                  </div>

                  {!account.isActive && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      leftIcon={<RotateCcw className="size-3.5" />}
                      onClick={() => {
                        setRestoreError(null);
                        setRestoreTarget(account);
                      }}
                    >
                      {t('admin.restoreAccountBtn')}
                    </Button>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Restore Account Confirmation Modal */}
      <Modal
        open={restoreTarget !== null}
        onClose={() => {
          if (restoreMutation.isPending) return;
          setRestoreError(null);
          setRestoreTarget(null);
        }}
        size="sm"
        title={
          restoreTarget
            ? t('admin.restoreAccountTitle', { name: restoreTarget.name })
            : t('admin.restoreAccountDefaultTitle')
        }
        description={
          restoreTarget
            ? `#${restoreTarget.id} · #${restoreTarget.userId}`
            : undefined
        }
        footer={
          restoreTarget && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setRestoreError(null);
                  setRestoreTarget(null);
                }}
                disabled={restoreMutation.isPending}
              >
                {t('common.cancel')}
              </Button>
              <Button
                loading={restoreMutation.isPending}
                leftIcon={<RotateCcw className="size-4" />}
                onClick={() => restoreMutation.mutate(restoreTarget.id)}
              >
                {t('admin.restoreAccountBtn')}
              </Button>
            </>
          )
        }
      >
        {restoreTarget && (
          <div className="space-y-3 text-sm text-muted-foreground">
            {restoreError && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-expense-subtle px-3.5 py-2.5 text-sm text-expense"
              >
                {restoreError}
              </div>
            )}
            <p>
              {t('admin.restoreAccountDesc', {
                name: restoreTarget.name,
                balance: formatMoney(
                  restoreTarget.currentBalance,
                  restoreTarget.currencyCode,
                ),
              })}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
