import { useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CheckCircle2,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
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
import { useTranslation } from '@/i18n';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import type { AdminUser } from '@/types/domain';
import { adminApi } from '../api/adminApi';
import {
  filterAdminUsers,
  restoreUserIdSchema,
  type AdminUserStatusFilter,
  type RestoreUserIdFormInput,
  type RestoreUserIdFormOutput,
} from '../utils/adminUtils';

type PendingUserAction =
  | { type: 'disable'; user: AdminUser }
  | { type: 'enable'; user: AdminUser }
  | { type: 'unlock'; user: AdminUser }
  | { type: 'delete'; user: AdminUser };

function formatDateTime(
  value: string | null,
  locale: string,
  neverLabel: string,
): string {
  if (!value) {
    return neverLabel;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function AdminUsersTab() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const showToast = useToastStore((state) => state.showToast);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdminUserStatusFilter>('ALL');
  const [pendingAction, setPendingAction] = useState<PendingUserAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const restoreFormId = useId();

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: adminApi.getUsers,
  });

  const filteredUsers = useMemo(
    () => filterAdminUsers(usersQuery.data ?? [], search, statusFilter),
    [usersQuery.data, search, statusFilter],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<RestoreUserIdFormInput, unknown, RestoreUserIdFormOutput>({
    resolver: zodResolver(restoreUserIdSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { userId: '' },
  });

  const userMutation = useMutation({
    mutationFn: async (action: PendingUserAction) => {
      if (action.type === 'disable') {
        await adminApi.disableUser(action.user.id);
      } else if (action.type === 'enable') {
        await adminApi.enableUser(action.user.id);
      } else if (action.type === 'unlock') {
        await adminApi.unlockUser(action.user.id);
      } else {
        await adminApi.deleteUser(action.user.id);
      }
      return action;
    },
    onSuccess: async (action) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] }),
      ]);
      setPendingAction(null);
      setActionError(null);
      const key =
        action.type === 'disable'
          ? 'admin.userDisabledToast'
          : action.type === 'enable'
            ? 'admin.userEnabledToast'
            : action.type === 'unlock'
              ? 'admin.userUnlockedToast'
              : 'admin.userDeletedToast';
      showToast({
        message: t(key, { username: action.user.username }),
        variant: 'success',
      });
    },
    onError: (error) => {
      setActionError(
        extractApiErrorMessage(error, t('admin.userStatusError')),
      );
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (userId: number) => {
      await adminApi.restoreUser(userId);
      return userId;
    },
    onSuccess: async (userId) => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      reset({ userId: '' });
      setRestoreError(null);
      setRestoreOpen(false);
      showToast({
        message: t('admin.userRestoredToast', { id: userId }),
        variant: 'success',
      });
    },
    onError: (error) => {
      setRestoreError(
        extractApiErrorMessage(error, t('admin.userRestoreError')),
      );
    },
  });

  const openActionModal = (action: PendingUserAction) => {
    setActionError(null);
    setPendingAction(action);
  };

  const closeActionModal = () => {
    if (userMutation.isPending) return;
    setActionError(null);
    setPendingAction(null);
  };

  const openRestoreModal = () => {
    setRestoreError(null);
    reset({ userId: '' });
    setRestoreOpen(true);
  };

  const closeRestoreModal = () => {
    if (restoreMutation.isPending) return;
    setRestoreError(null);
    reset({ userId: '' });
    setRestoreOpen(false);
  };

  const totalCount = usersQuery.data?.length ?? 0;
  const activeCount = useMemo(
    () => (usersQuery.data ?? []).filter((user) => user.isActive).length,
    [usersQuery.data],
  );
  const disabledCount = totalCount - activeCount;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <Input
              label={t('admin.searchUsers')}
              placeholder={t('admin.searchUsersPlaceholder')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              leftSlot={<Search className="size-4" aria-hidden="true" />}
            />
            <Select
              label={t('common.status')}
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as AdminUserStatusFilter)
              }
              options={[
                { value: 'ALL', label: t('admin.allUsersCount', { count: totalCount }) },
                { value: 'ACTIVE', label: t('admin.activeUsersCount', { count: activeCount }) },
                { value: 'DISABLED', label: t('admin.disabledUsersCount', { count: disabledCount }) },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={openRestoreModal}
              leftIcon={<RotateCcw className="size-4" />}
            >
              {t('admin.restoreUserById')}
            </Button>
          </div>
        </div>
      </Card>

      {usersQuery.isLoading ? (
        <SkeletonTableRows rows={5} columns={6} />
      ) : usersQuery.isError ? (
        <EmptyState
          variant="error"
          title={t('admin.usersErrorTitle')}
          description={extractApiErrorMessage(
            usersQuery.error,
            t('admin.usersErrorDesc'),
          )}
          action={
            <Button onClick={() => void usersQuery.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : filteredUsers.length === 0 ? (
        <EmptyState
          icon={<Users className="size-6" />}
          title={
            totalCount === 0 ? t('admin.noUsersFound') : t('admin.noUsersMatch')
          }
          description={
            totalCount === 0
              ? t('admin.noUsersEmptyDesc')
              : t('admin.noUsersFilterDesc')
          }
          action={
            totalCount > 0 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('ALL');
                }}
              >
                {t('common.clearFilters')}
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
                {t('admin.tabUsers')}
              </caption>
              <thead className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    ID
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.userCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.roleCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('common.currency')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('common.status')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.lastLoginCol')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((user) => {
                  const isSelf = user.id === currentUser?.id;
                  const isAdmin = user.role.toUpperCase().includes('ADMIN');

                  return (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-4 py-3 font-medium text-muted-foreground mono-num">
                        #{user.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-foreground">
                            {user.username}
                          </span>
                          {isSelf && (
                            <Badge variant="transfer">{t('common.you')}</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {user.fullName ? `${user.fullName} · ` : ''}
                          {user.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={isAdmin ? 'transfer' : 'muted'}>
                          {user.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground mono-num">
                        {user.defaultCurrency}
                      </td>
                      <td className="px-4 py-3">
                        {user.isActive ? (
                          <Badge variant="income" icon={<CheckCircle2 />}>
                            {t('common.active')}
                          </Badge>
                        ) : (
                          <Badge variant="warning" icon={<Ban />}>
                            {t('common.disabled')}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground mono-num">
                        {formatDateTime(user.lastLoginAt, locale, t('common.never'))}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {user.isActive ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={isSelf}
                              title={
                                isSelf ? t('admin.cannotDisableSelf') : undefined
                              }
                              leftIcon={<Ban className="size-3.5" />}
                              onClick={() =>
                                openActionModal({ type: 'disable', user })
                              }
                            >
                              {t('admin.disable')}
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<CheckCircle2 className="size-3.5" />}
                              onClick={() =>
                                openActionModal({ type: 'enable', user })
                              }
                            >
                              {t('admin.enable')}
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isSelf}
                            title={
                              isSelf ? t('admin.cannotUnlockSelf') : undefined
                            }
                            leftIcon={<Unlock className="size-3.5" />}
                            onClick={() =>
                              openActionModal({ type: 'unlock', user })
                            }
                          >
                            {t('admin.unlock')}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={isSelf}
                            title={
                              isSelf ? t('admin.cannotDeleteSelf') : undefined
                            }
                            leftIcon={<Trash2 className="size-3.5" />}
                            onClick={() =>
                              openActionModal({ type: 'delete', user })
                            }
                          >
                            {t('admin.softDelete')}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards (<640px) */}
          <div className="space-y-3 sm:hidden">
            {filteredUsers.map((user) => {
              const isSelf = user.id === currentUser?.id;
              const isAdmin = user.role.toUpperCase().includes('ADMIN');

              return (
                <Card key={user.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground mono-num">
                          #{user.id}
                        </span>
                        <span className="truncate font-semibold text-foreground">
                          {user.username}
                        </span>
                        {isSelf && <Badge variant="transfer">{t('common.you')}</Badge>}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {user.email}
                      </p>
                      {user.fullName && (
                        <p className="truncate text-xs text-muted-foreground">
                          {user.fullName}
                        </p>
                      )}
                    </div>
                    {user.isActive ? (
                      <Badge variant="income" icon={<CheckCircle2 />}>
                        {t('common.active')}
                      </Badge>
                    ) : (
                      <Badge variant="warning" icon={<Ban />}>
                        {t('common.disabled')}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant={isAdmin ? 'transfer' : 'muted'}>
                      {user.role}
                    </Badge>
                    <span className="mono-num">
                      {t('common.currency')}: {user.defaultCurrency}
                    </span>
                    <span className="mono-num">
                      {t('admin.lastLoginCol')}:{' '}
                      {formatDateTime(user.lastLoginAt, locale, t('common.never'))}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {user.isActive ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        disabled={isSelf}
                        title={
                          isSelf ? t('admin.cannotDisableSelf') : undefined
                        }
                        leftIcon={<Ban className="size-3.5" />}
                        onClick={() =>
                          openActionModal({ type: 'disable', user })
                        }
                      >
                        {t('admin.disable')}
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        leftIcon={<CheckCircle2 className="size-3.5" />}
                        onClick={() =>
                          openActionModal({ type: 'enable', user })
                        }
                      >
                        {t('admin.enable')}
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      disabled={isSelf}
                      title={isSelf ? t('admin.cannotUnlockSelf') : undefined}
                      leftIcon={<Unlock className="size-3.5" />}
                      onClick={() => openActionModal({ type: 'unlock', user })}
                    >
                      {t('admin.unlock')}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      className="flex-1"
                      disabled={isSelf}
                      title={
                        isSelf ? t('admin.cannotDeleteSelf') : undefined
                      }
                      leftIcon={<Trash2 className="size-3.5" />}
                      onClick={() => openActionModal({ type: 'delete', user })}
                    >
                      {t('admin.softDelete')}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* User Status / Delete Confirmation Modal */}
      <Modal
        open={pendingAction !== null}
        onClose={closeActionModal}
        size="sm"
        title={
          pendingAction?.type === 'disable'
            ? t('admin.disableUserTitle', { username: pendingAction.user.username })
            : pendingAction?.type === 'enable'
              ? t('admin.enableUserTitle', { username: pendingAction.user.username })
              : pendingAction?.type === 'unlock'
                ? t('admin.unlockUserTitle', { username: pendingAction.user.username })
                : pendingAction
                  ? t('admin.deleteUserTitle', { username: pendingAction.user.username })
                  : t('admin.confirmAction')
        }
        description={
          pendingAction
            ? `#${pendingAction.user.id} (${pendingAction.user.email})`
            : undefined
        }
        footer={
          pendingAction && (
            <>
              <Button
                variant="secondary"
                onClick={closeActionModal}
                disabled={userMutation.isPending}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant={
                  pendingAction.type === 'enable' ||
                  pendingAction.type === 'unlock'
                    ? 'primary'
                    : 'destructive'
                }
                loading={userMutation.isPending}
                onClick={() => userMutation.mutate(pendingAction)}
              >
                {pendingAction.type === 'disable'
                  ? t('admin.disableUserBtn')
                  : pendingAction.type === 'enable'
                    ? t('admin.enableUserBtn')
                    : pendingAction.type === 'unlock'
                      ? t('admin.unlockUserBtn')
                      : t('admin.deleteUserBtn')}
              </Button>
            </>
          )
        }
      >
        {pendingAction && (
          <div className="space-y-3 text-sm text-foreground">
            {actionError && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-expense-subtle px-3.5 py-2.5 text-sm text-expense"
              >
                {actionError}
              </div>
            )}

            {pendingAction.type === 'disable' && (
              <p className="text-muted-foreground">
                {t('admin.disableUserDesc', { username: pendingAction.user.username })}
              </p>
            )}

            {pendingAction.type === 'enable' && (
              <p className="text-muted-foreground">
                {t('admin.enableUserDesc', { username: pendingAction.user.username })}
              </p>
            )}

            {pendingAction.type === 'unlock' && (
              <p className="text-muted-foreground">
                {t('admin.unlockUserDesc', { username: pendingAction.user.username })}
              </p>
            )}

            {pendingAction.type === 'delete' && (
              <div className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-expense-subtle p-3 text-expense">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>
                  {t('admin.deleteUserDesc', { username: pendingAction.user.username })}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Restore User by ID Modal */}
      <Modal
        open={restoreOpen}
        onClose={closeRestoreModal}
        isDirty={isDirty}
        size="sm"
        title={t('admin.restoreUserById')}
        description={t('admin.restoreUserDesc')}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={closeRestoreModal}
              disabled={restoreMutation.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form={restoreFormId}
              loading={restoreMutation.isPending}
              leftIcon={<RotateCcw className="size-4" />}
            >
              {t('admin.restoreUserBtn')}
            </Button>
          </>
        }
      >
        <form
          id={restoreFormId}
          noValidate
          onSubmit={handleSubmit((data) => {
            setRestoreError(null);
            restoreMutation.mutate(data.userId);
          })}
          className="space-y-4"
        >
          {restoreError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-expense-subtle px-3.5 py-2.5 text-sm text-expense"
            >
              {restoreError}
            </div>
          )}

          <Input
            label={t('admin.userIdLabel')}
            required
            inputMode="numeric"
            placeholder="e.g. 42"
            className="mono-num"
            hint={t('admin.userIdHint')}
            error={errors.userId?.message}
            {...register('userId')}
          />
        </form>
      </Modal>
    </div>
  );
}
