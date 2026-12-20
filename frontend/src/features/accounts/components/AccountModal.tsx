import { useEffect, useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { bankMappingsApi } from '@/features/bank-sync/api';
import {
  InlineSepayLinkFields,
  type InlineSepayValues,
} from '@/features/bank-sync/components/InlineSepayLinkFields';
import type { BankAccountMapping } from '@/features/bank-sync/types';
import { useTranslation, type TranslationKey } from '@/i18n';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import type { Account, AccountType } from '@/types/domain';
import { accountsApi } from '../api/accountsApi';
import {
  ACCOUNT_TYPES,
  accountCreateSchema,
  accountUpdateSchema,
  type AccountCreateFormValues,
  type AccountUpdateFormValues,
} from '../utils/accountUtils';

const ACCOUNT_TYPE_LABEL_KEYS: Record<AccountType, TranslationKey> = {
  CASH: 'accountType.CASH',
  BANK: 'accountType.BANK',
  E_WALLET: 'accountType.E_WALLET',
  CREDIT_CARD: 'accountType.CREDIT_CARD',
};

const COMMON_CURRENCIES = ['VND', 'USD', 'EUR', 'GBP', 'JPY', 'SGD', 'AUD'];
const ACCOUNT_COLOR_SWATCHES = [
  '#1D4ED8',
  '#047857',
  '#B45309',
  '#6D28D9',
  '#0F766E',
  '#DC2626',
];

export interface AccountModalProps {
  open: boolean;
  account: Account | null;
  onClose: () => void;
  onSaved?: (account: Account) => void;
  onDeleted?: (accountId: number) => void;
}

function buildCurrencyOptions(currentCurrency?: string) {
  const normalized = currentCurrency?.trim().toUpperCase();
  const codes =
    normalized && !COMMON_CURRENCIES.includes(normalized)
      ? [normalized, ...COMMON_CURRENCIES]
      : COMMON_CURRENCIES;

  return codes.map((code) => ({ value: code, label: code }));
}

interface CreateAccountFormProps {
  formId: string;
  defaultCurrency: string;
  onDirtyChange: (dirty: boolean) => void;
  onPendingChange: (pending: boolean) => void;
  onError: (message: string | null) => void;
  onSuccess: (account: Account) => void;
}

const DEFAULT_SEPAY_VALUES: InlineSepayValues = {
  enabled: false,
  gateway: '',
  accountNumber: '',
  subAccount: '',
  autoSyncEnabled: true,
  sepayBankAccountId: '',
};

function CreateAccountForm({
  formId,
  defaultCurrency,
  onDirtyChange,
  onPendingChange,
  onError,
  onSuccess,
}: CreateAccountFormProps) {
  const { t } = useTranslation();
  const showToast = useToastStore((state) => state.showToast);
  const queryClient = useQueryClient();

  const initialValues = useMemo<AccountCreateFormValues>(
    () => ({
      name: '',
      type: 'BANK',
      currencyCode: defaultCurrency,
      initialBalance: '0',
      icon: '',
      color: '#1D4ED8',
    }),
    [defaultCurrency],
  );

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<AccountCreateFormValues>({
    resolver: zodResolver(accountCreateSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: initialValues,
  });

  const [sepayValues, setSepayValues] = useState<InlineSepayValues>(
    DEFAULT_SEPAY_VALUES,
  );
  const [sepayError, setSepayError] = useState<string | null>(null);

  const watchedType = useWatch({ control, name: 'type' });
  const watchedColor = useWatch({ control, name: 'color' }) ?? '';
  const isBankType = watchedType === 'BANK';
  const sepayDirty =
    sepayValues.enabled ||
    sepayValues.accountNumber.trim().length > 0 ||
    sepayValues.gateway.trim().length > 0 ||
    sepayValues.subAccount.trim().length > 0;

  useEffect(() => {
    onDirtyChange(isDirty || (isBankType && sepayDirty));
  }, [isDirty, isBankType, sepayDirty, onDirtyChange]);

  const mutation = useMutation({
    mutationFn: async (values: AccountCreateFormValues) => {
      const created = await accountsApi.createAccount({
        name: values.name,
        type: values.type as AccountType,
        currencyCode: values.currencyCode || defaultCurrency,
        initialBalance: values.initialBalance,
        icon: values.icon || undefined,
        color: values.color || undefined,
      });

      if (values.type === 'BANK' && sepayValues.enabled) {
        try {
          await bankMappingsApi.createMapping({
            accountId: created.id,
            provider: 'SEPAY',
            gateway: sepayValues.gateway.trim() || undefined,
            accountNumber: sepayValues.accountNumber.trim(),
            subAccount: sepayValues.subAccount.trim() || undefined,
            autoSyncEnabled: sepayValues.autoSyncEnabled,
            sepayBankAccountId:
              sepayValues.sepayBankAccountId.trim() || undefined,
          });
          await queryClient.invalidateQueries({ queryKey: ['bank-mappings'] });
        } catch (linkError) {
          showToast({
            message: extractApiErrorMessage(
              linkError,
              t('accounts.sepayLinkFailedCreate', { name: created.name }),
            ),
            variant: 'warning',
          });
        }
      }

      return created;
    },
    onSuccess: (created) => {
      onSuccess(created);
    },
    onError: (error) => {
      onError(extractApiErrorMessage(error, t('accounts.createError')));
    },
  });

  useEffect(() => {
    onPendingChange(mutation.isPending);
  }, [mutation.isPending, onPendingChange]);

  return (
    <form
      id={formId}
      noValidate
      onSubmit={handleSubmit((values) => {
        onError(null);
        if (
          values.type === 'BANK' &&
          sepayValues.enabled &&
          !sepayValues.accountNumber.trim()
        ) {
          setSepayError(t('accounts.sepayAccountNumberRequired'));
          return;
        }
        setSepayError(null);
        mutation.mutate(values);
      })}
      className="space-y-4"
    >
      <Input
        label={t('accounts.accountName')}
        required
        placeholder={t('accounts.accountNamePlaceholder')}
        error={errors.name?.message}
        {...register('name')}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label={t('accounts.accountType')}
          required
          error={errors.type?.message}
          options={ACCOUNT_TYPES.map((type) => ({
            value: type,
            label: t(ACCOUNT_TYPE_LABEL_KEYS[type]),
          }))}
          {...register('type')}
        />

        <Select
          label={t('common.currency')}
          error={errors.currencyCode?.message}
          options={buildCurrencyOptions(defaultCurrency)}
          {...register('currencyCode')}
        />
      </div>

      <Input
        label={t('accounts.initialBalance')}
        required
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0"
        placeholder="0.00"
        className="mono-num"
        hint={t('accounts.initialBalanceHintCreate')}
        error={errors.initialBalance?.message}
        {...register('initialBalance')}
      />

      <div>
        <Input
          label={t('accounts.accentColor')}
          placeholder="#1D4ED8"
          className="mono-num"
          error={errors.color?.message}
          rightSlot={
            watchedColor ? (
              <span
                className="inline-block size-4 rounded-full border border-border"
                style={{ backgroundColor: watchedColor }}
                aria-hidden="true"
              />
            ) : undefined
          }
          {...register('color')}
        />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {ACCOUNT_COLOR_SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={t('accounts.selectColorAria', { color: swatch })}
              onClick={() => setValue('color', swatch, { shouldDirty: true, shouldValidate: true })}
              className="size-6 rounded-full border border-border cursor-pointer transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              style={{ backgroundColor: swatch }}
            />
          ))}
        </div>
      </div>

      {isBankType && (
        <InlineSepayLinkFields
          value={sepayValues}
          onChange={(next) => {
            setSepayValues(next);
            if (sepayError && next.accountNumber.trim()) {
              setSepayError(null);
            }
          }}
          accountNumberError={sepayError}
          disabled={mutation.isPending}
        />
      )}
    </form>
  );
}

interface EditAccountFormProps {
  formId: string;
  account: Account;
  existingMapping: BankAccountMapping | null;
  defaultCurrency: string;
  onDirtyChange: (dirty: boolean) => void;
  onPendingChange: (pending: boolean) => void;
  onError: (message: string | null) => void;
  onSuccess: (account: Account) => void;
}

function EditAccountForm({
  formId,
  account,
  existingMapping,
  defaultCurrency,
  onDirtyChange,
  onPendingChange,
  onError,
  onSuccess,
}: EditAccountFormProps) {
  const { t } = useTranslation();
  const showToast = useToastStore((state) => state.showToast);
  const queryClient = useQueryClient();

  const initialValues = useMemo<AccountUpdateFormValues>(
    () => ({
      name: account.name,
      type: account.type,
      currencyCode: account.currencyCode || defaultCurrency,
      icon: account.icon ?? '',
      color: account.color ?? '',
      isActive: account.isActive,
    }),
    [account, defaultCurrency],
  );

  const initialSepay = useMemo<InlineSepayValues>(
    () =>
      existingMapping
        ? {
            enabled: true,
            gateway: existingMapping.gateway ?? '',
            accountNumber: existingMapping.accountNumber,
            subAccount: existingMapping.subAccount ?? '',
            autoSyncEnabled: existingMapping.autoSyncEnabled,
            sepayBankAccountId: existingMapping.sepayBankAccountId ?? '',
          }
        : DEFAULT_SEPAY_VALUES,
    [existingMapping],
  );

  const [sepayValues, setSepayValues] = useState<InlineSepayValues>(
    initialSepay,
  );
  const [sepayError, setSepayError] = useState<string | null>(null);

  useEffect(() => {
    setSepayValues(initialSepay);
  }, [initialSepay]);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<AccountUpdateFormValues>({
    resolver: zodResolver(accountUpdateSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: initialValues,
  });

  const watchedType = useWatch({ control, name: 'type' });
  const watchedColor = useWatch({ control, name: 'color' }) ?? '';
  const isBankType = watchedType === 'BANK';
  const sepayDirty =
    sepayValues.enabled !== initialSepay.enabled ||
    sepayValues.gateway !== initialSepay.gateway ||
    sepayValues.accountNumber !== initialSepay.accountNumber ||
    sepayValues.subAccount !== initialSepay.subAccount ||
    sepayValues.autoSyncEnabled !== initialSepay.autoSyncEnabled ||
    sepayValues.sepayBankAccountId !== initialSepay.sepayBankAccountId;

  useEffect(() => {
    onDirtyChange(isDirty || (isBankType && sepayDirty));
  }, [isDirty, isBankType, sepayDirty, onDirtyChange]);

  const mutation = useMutation({
    mutationFn: async (values: AccountUpdateFormValues) => {
      const updated = await accountsApi.updateAccount(account.id, {
        name: values.name,
        type: values.type as AccountType,
        currencyCode: values.currencyCode || defaultCurrency,
        icon: values.icon ?? '',
        color: values.color ?? '',
        isActive: values.isActive,
      });

      if (values.type === 'BANK' && sepayDirty) {
        try {
          if (!existingMapping && sepayValues.enabled) {
            await bankMappingsApi.createMapping({
              accountId: updated.id,
              provider: 'SEPAY',
              gateway: sepayValues.gateway.trim() || undefined,
              accountNumber: sepayValues.accountNumber.trim(),
              subAccount: sepayValues.subAccount.trim() || undefined,
              autoSyncEnabled: sepayValues.autoSyncEnabled,
              sepayBankAccountId:
                sepayValues.sepayBankAccountId.trim() || undefined,
            });
          } else if (existingMapping && sepayValues.enabled) {
            await bankMappingsApi.updateMapping(existingMapping.id, {
              gateway: sepayValues.gateway.trim(),
              accountNumber: sepayValues.accountNumber.trim(),
              subAccount: sepayValues.subAccount.trim(),
              autoSyncEnabled: sepayValues.autoSyncEnabled,
              sepayBankAccountId: sepayValues.sepayBankAccountId.trim(),
            });
          } else if (existingMapping && !sepayValues.enabled) {
            await bankMappingsApi.deleteMapping(existingMapping.id);
          }
          await queryClient.invalidateQueries({ queryKey: ['bank-mappings'] });
        } catch (linkError) {
          showToast({
            message: extractApiErrorMessage(
              linkError,
              t('accounts.sepayLinkFailedUpdate', { name: updated.name }),
            ),
            variant: 'warning',
          });
        }
      }

      return updated;
    },
    onSuccess: (updated) => {
      onSuccess(updated);
    },
    onError: (error) => {
      onError(extractApiErrorMessage(error, t('accounts.updateError')));
    },
  });

  useEffect(() => {
    onPendingChange(mutation.isPending);
  }, [mutation.isPending, onPendingChange]);

  return (
    <form
      id={formId}
      noValidate
      onSubmit={handleSubmit((values) => {
        onError(null);
        if (
          values.type === 'BANK' &&
          sepayValues.enabled &&
          !sepayValues.accountNumber.trim()
        ) {
          setSepayError(t('accounts.sepayAccountNumberRequired'));
          return;
        }
        setSepayError(null);
        mutation.mutate(values);
      })}
      className="space-y-4"
    >
      <Input
        label={t('accounts.accountName')}
        required
        placeholder={t('accounts.accountNamePlaceholder')}
        error={errors.name?.message}
        {...register('name')}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label={t('accounts.accountType')}
          required
          error={errors.type?.message}
          options={ACCOUNT_TYPES.map((type) => ({
            value: type,
            label: t(ACCOUNT_TYPE_LABEL_KEYS[type]),
          }))}
          {...register('type')}
        />

        <Select
          label={t('common.currency')}
          error={errors.currencyCode?.message}
          options={buildCurrencyOptions(account.currencyCode || defaultCurrency)}
          {...register('currencyCode')}
        />
      </div>

      <Input
        label={t('accounts.initialBalance')}
        value={String(account.initialBalance)}
        disabled
        readOnly
        className="mono-num"
        hint={t('accounts.initialBalanceHintEdit')}
      />

      <div>
        <Input
          label={t('accounts.accentColor')}
          placeholder="#1D4ED8"
          className="mono-num"
          error={errors.color?.message}
          rightSlot={
            watchedColor ? (
              <span
                className="inline-block size-4 rounded-full border border-border"
                style={{ backgroundColor: watchedColor }}
                aria-hidden="true"
              />
            ) : undefined
          }
          {...register('color')}
        />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {ACCOUNT_COLOR_SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={t('accounts.selectColorAria', { color: swatch })}
              onClick={() => setValue('color', swatch, { shouldDirty: true, shouldValidate: true })}
              className="size-6 rounded-full border border-border cursor-pointer transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              style={{ backgroundColor: swatch }}
            />
          ))}
        </div>
      </div>

      {isBankType && (
        <InlineSepayLinkFields
          value={sepayValues}
          onChange={(next) => {
            setSepayValues(next);
            if (sepayError && next.accountNumber.trim()) {
              setSepayError(null);
            }
          }}
          accountNumberError={sepayError}
          disabled={mutation.isPending}
          isAlreadyLinked={existingMapping !== null}
        />
      )}

      <label className="flex min-h-11 sm:min-h-9 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3.5 py-2 text-sm text-foreground">
        <input
          type="checkbox"
          className="size-4 rounded border-input-border accent-accent cursor-pointer"
          {...register('isActive')}
        />
        <span>{t('accounts.isActiveLabel')}</span>
      </label>
    </form>
  );
}

export function AccountModal({
  open,
  account,
  onClose,
  onSaved,
  onDeleted,
}: AccountModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const showToast = useToastStore((state) => state.showToast);

  const defaultCurrency = user?.defaultCurrency ?? user?.currency ?? 'VND';
  const isEditing = account !== null;

  const [isDirty, setIsDirty] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (open) {
      setIsDirty(false);
      setIsSubmitting(false);
      setSubmitError(null);
      setConfirmingDelete(false);
    }
  }, [open, account?.id]);

  const mappingsQuery = useQuery({
    queryKey: ['bank-mappings'],
    queryFn: bankMappingsApi.getMappings,
    enabled: open && isEditing && account?.type === 'BANK',
  });

  const existingMapping = useMemo<BankAccountMapping | null>(() => {
    if (!account) return null;
    return (
      mappingsQuery.data?.find((item) => item.accountId === account.id) ?? null
    );
  }, [account, mappingsQuery.data]);

  const invalidateAccountQueries = async (accountId?: number) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['accounts'] }),
      queryClient.invalidateQueries({ queryKey: ['bank-mappings'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      ...(accountId !== undefined
        ? [queryClient.invalidateQueries({ queryKey: ['accounts', accountId] })]
        : []),
    ]);
  };

  const deleteMutation = useMutation({
    mutationFn: (id: number) => accountsApi.deleteAccount(id),
    onSuccess: async (_, deletedId) => {
      await invalidateAccountQueries(deletedId);
      showToast({
        message: t('accounts.deletedToast', { name: account?.name ?? '' }),
        variant: 'info',
      });
      onDeleted?.(deletedId);
      onClose();
    },
    onError: (error) => {
      setSubmitError(
        extractApiErrorMessage(error, t('accounts.deleteError')),
      );
      setConfirmingDelete(false);
    },
  });

  const handleSavedSuccess = async (saved: Account) => {
    await invalidateAccountQueries(saved.id);
    showToast({
      message: isEditing
        ? t('accounts.updatedToast', { name: saved.name })
        : t('accounts.createdToast', { name: saved.name }),
      variant: 'success',
    });
    onSaved?.(saved);
    onClose();
  };

  const busy = isSubmitting || deleteMutation.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? t('accounts.modalEditTitle') : t('accounts.modalAddTitle')}
      description={
        isEditing
          ? t('accounts.modalEditDesc')
          : t('accounts.modalAddDesc')
      }
      isDirty={isDirty}
      size="md"
      footer={({ requestClose }) => (
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {isEditing && !confirmingDelete && (
              <Button
                variant="destructive"
                size="sm"
                leftIcon={<Trash2 className="size-4" />}
                disabled={busy}
                onClick={() => setConfirmingDelete(true)}
              >
                {t('common.delete')}
              </Button>
            )}
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              size="md"
              disabled={busy}
              onClick={requestClose}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form={formId}
              variant="primary"
              size="md"
              loading={isSubmitting}
              disabled={deleteMutation.isPending}
            >
              {isEditing ? t('common.saveChanges') : t('accounts.createAccount')}
            </Button>
          </div>
        </div>
      )}
    >
      <div className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-expense-subtle px-3.5 py-2.5 text-sm text-expense"
          >
            {submitError}
          </div>
        )}

        {isEditing && confirmingDelete && account && (
          <div
            role="alertdialog"
            aria-label={t('accounts.deleteConfirmTitle', { name: account.name })}
            className="flex flex-col gap-3 rounded-md border border-destructive/40 bg-expense-subtle p-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5 text-sm text-foreground">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-expense"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  {t('accounts.deleteConfirmTitle', { name: account.name })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('accounts.deleteConfirmDesc')}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={deleteMutation.isPending}
                onClick={() => setConfirmingDelete(false)}
              >
                {t('common.keepEditing')}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                loading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(account.id)}
              >
                {t('common.confirmDelete')}
              </Button>
            </div>
          </div>
        )}

        {open &&
          (account ? (
            <EditAccountForm
              key={`edit-${account.id}-${existingMapping?.id ?? 'none'}`}
              formId={formId}
              account={account}
              existingMapping={existingMapping}
              defaultCurrency={defaultCurrency}
              onDirtyChange={setIsDirty}
              onPendingChange={setIsSubmitting}
              onError={setSubmitError}
              onSuccess={handleSavedSuccess}
            />
          ) : (
            <CreateAccountForm
              key="create-account"
              formId={formId}
              defaultCurrency={defaultCurrency}
              onDirtyChange={setIsDirty}
              onPendingChange={setIsSubmitting}
              onError={setSubmitError}
              onSuccess={handleSavedSuccess}
            />
          ))}
      </div>
    </Modal>
  );
}
