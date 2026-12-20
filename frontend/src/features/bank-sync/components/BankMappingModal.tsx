import { useEffect, useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, Landmark } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatMoney } from '@/lib/money';
import { useToastStore } from '@/stores/toastStore';
import type { Account, AccountType } from '@/types/domain';
import { bankMappingsApi } from '../api';

const ACCOUNT_TYPE_LABEL_KEYS: Record<AccountType, TranslationKey> = {
  CASH: 'accountType.CASH',
  BANK: 'accountType.BANK',
  E_WALLET: 'accountType.E_WALLET',
  CREDIT_CARD: 'accountType.CREDIT_CARD',
};
import type { BankAccountMapping, RemoteSepayAccount } from '../types';
import {
  bankMappingFormSchema,
  invalidateBankSyncQueries,
  maskAccountNumber,
  pickDefaultBankAccountId,
  prioritizeBankAccounts,
  type BankMappingFormValues,
} from '../utils';

export interface BankMappingModalProps {
  open: boolean;
  mapping: BankAccountMapping | null;
  accounts: readonly Account[];
  existingMappings: readonly BankAccountMapping[];
  allowRemoteFetch: boolean;
  onClose: () => void;
}

interface MappingFormBodyProps {
  formId: string;
  mapping: BankAccountMapping | null;
  accounts: readonly Account[];
  existingMappings: readonly BankAccountMapping[];
  allowRemoteFetch: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onPendingChange: (pending: boolean) => void;
  onError: (message: string | null) => void;
  onSuccess: (saved: BankAccountMapping) => void;
}

function MappingFormBody({
  formId,
  mapping,
  accounts,
  existingMappings,
  allowRemoteFetch,
  onDirtyChange,
  onPendingChange,
  onError,
  onSuccess,
}: MappingFormBodyProps) {
  const { t } = useTranslation();
  const isEditing = mapping !== null;
  const prioritizedAccounts = useMemo(
    () => prioritizeBankAccounts(accounts),
    [accounts],
  );

  const defaultAccountId = useMemo(() => {
    if (mapping) {
      return String(mapping.accountId);
    }
    const picked = pickDefaultBankAccountId(accounts, existingMappings);
    return picked !== null ? String(picked) : '';
  }, [mapping, accounts, existingMappings]);

  const initialValues = useMemo<BankMappingFormValues>(
    () => ({
      accountId: defaultAccountId,
      gateway: mapping?.gateway ?? '',
      accountNumber: mapping?.accountNumber ?? '',
      subAccount: mapping?.subAccount ?? '',
      autoSyncEnabled: mapping?.autoSyncEnabled ?? true,
      sepayBankAccountId: mapping?.sepayBankAccountId ?? '',
    }),
    [defaultAccountId, mapping],
  );

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isDirty },
  } = useForm<BankMappingFormValues>({
    resolver: zodResolver(bankMappingFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: initialValues,
  });

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const [remoteAccounts, setRemoteAccounts] = useState<RemoteSepayAccount[] | null>(
    null,
  );
  const [remoteError, setRemoteError] = useState<string | null>(null);

  const fetchRemoteMutation = useMutation({
    mutationFn: bankMappingsApi.getRemoteAccounts,
    onSuccess: (list) => {
      setRemoteError(null);
      setRemoteAccounts(list);
    },
    onError: (error) => {
      setRemoteError(
        extractApiErrorMessage(error, t('bankSync.fetchRemoteError')),
      );
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: BankMappingFormValues) => {
      const gateway = values.gateway?.trim() || undefined;
      const subAccount = values.subAccount?.trim() || undefined;
      const sepayBankAccountId = values.sepayBankAccountId?.trim() || undefined;

      if (mapping) {
        return bankMappingsApi.updateMapping(mapping.id, {
          gateway: values.gateway?.trim() ?? '',
          accountNumber: values.accountNumber.trim(),
          subAccount: values.subAccount?.trim() ?? '',
          autoSyncEnabled: values.autoSyncEnabled,
          sepayBankAccountId: values.sepayBankAccountId?.trim() ?? '',
        });
      }

      return bankMappingsApi.createMapping({
        accountId: Number(values.accountId),
        provider: 'SEPAY',
        gateway,
        accountNumber: values.accountNumber.trim(),
        subAccount,
        autoSyncEnabled: values.autoSyncEnabled,
        sepayBankAccountId,
      });
    },
    onSuccess: (saved) => {
      onSuccess(saved);
    },
    onError: (error) => {
      onError(
        extractApiErrorMessage(
          error,
          isEditing
            ? t('bankSync.mappingUpdateError')
            : t('bankSync.mappingCreateError'),
        ),
      );
    },
  });

  useEffect(() => {
    onPendingChange(saveMutation.isPending);
  }, [saveMutation.isPending, onPendingChange]);

  const handlePickRemoteAccount = (remote: RemoteSepayAccount) => {
    setValue('gateway', remote.bankBrandName, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue('accountNumber', remote.accountNumber, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue('sepayBankAccountId', remote.sepayBankAccountId, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const accountOptions = useMemo(
    () =>
      prioritizedAccounts.map((acc) => ({
        value: String(acc.id),
        label: `${acc.name} (${t(ACCOUNT_TYPE_LABEL_KEYS[acc.type])} · ${acc.currencyCode}${acc.isActive ? '' : ` · ${t('common.inactive')}`})`,
      })),
    [prioritizedAccounts, t],
  );

  return (
    <form
      id={formId}
      noValidate
      onSubmit={handleSubmit((values) => {
        onError(null);
        saveMutation.mutate(values);
      })}
      className="space-y-4"
    >
      <Select
        label={t('bankSync.valenceAccount')}
        required
        disabled={isEditing}
        placeholder={t('bankSync.selectAccountPlaceholder')}
        options={accountOptions}
        error={errors.accountId?.message}
        hint={
          isEditing
            ? t('bankSync.valenceAccountHintEdit')
            : t('bankSync.valenceAccountHintCreate')
        }
        {...register('accountId')}
      />

      {allowRemoteFetch && (
        <div className="rounded-lg border border-border bg-muted/25 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">
                {t('bankSync.importFromSepayApi')}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('bankSync.importFromSepayDesc')}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={fetchRemoteMutation.isPending}
              leftIcon={<Download className="size-3.5" />}
              onClick={() => fetchRemoteMutation.mutate()}
            >
              {t('bankSync.fetchFromSepay')}
            </Button>
          </div>

          {remoteError && (
            <p className="text-xs text-warning" role="status">
              {remoteError}
            </p>
          )}

          {remoteAccounts !== null &&
            (remoteAccounts.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {t('bankSync.noRemoteAccountsShort')}
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-md border border-border bg-card">
                {remoteAccounts.map((remote) => (
                  <li
                    key={remote.sepayBankAccountId}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-medium text-foreground">
                          {remote.bankBrandName}
                        </span>
                        <span className="mono-num text-xs text-muted-foreground">
                          {maskAccountNumber(remote.accountNumber)}
                        </span>
                        {!remote.active && (
                          <Badge variant="warning">{t('common.inactive')}</Badge>
                        )}
                      </div>
                      {remote.accumulated !== null && (
                        <p className="mono-num text-xs text-muted-foreground">
                          {t('dashboard.balance')}: {formatMoney(remote.accumulated, 'VND')}
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handlePickRemoteAccount(remote)}
                    >
                      {t('common.use')}
                    </Button>
                  </li>
                ))}
              </ul>
            ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label={t('bankSync.gatewayLabel')}
          placeholder={t('bankSync.gatewayExamples')}
          leftSlot={<Landmark className="size-4" />}
          error={errors.gateway?.message}
          {...register('gateway')}
        />

        <Input
          label={t('bankSync.bankAccountNumber')}
          required
          placeholder="e.g. 1017588888"
          className="mono-num"
          error={errors.accountNumber?.message}
          {...register('accountNumber')}
        />
      </div>

      <Input
        label={t('bankSync.subAccountLabel')}
        placeholder="e.g. VA123456"
        className="mono-num"
        hint={t('bankSync.subAccountHint')}
        error={errors.subAccount?.message}
        {...register('subAccount')}
      />

      <input type="hidden" {...register('sepayBankAccountId')} />

      <label className="flex min-h-11 sm:min-h-9 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3.5 py-2 text-sm text-foreground">
        <input
          type="checkbox"
          className="size-4 rounded border-input-border accent-accent cursor-pointer"
          {...register('autoSyncEnabled')}
        />
        <span>{t('bankSync.autoSyncModalCheckbox')}</span>
      </label>
    </form>
  );
}

export function BankMappingModal({
  open,
  mapping,
  accounts,
  existingMappings,
  allowRemoteFetch,
  onClose,
}: BankMappingModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const isEditing = mapping !== null;
  const [isDirty, setIsDirty] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setIsDirty(false);
      setIsSubmitting(false);
      setSubmitError(null);
    }
  }, [open, mapping?.id]);

  const handleSuccess = async (saved: BankAccountMapping) => {
    await invalidateBankSyncQueries(queryClient);
    showToast({
      message: isEditing
        ? t('bankSync.mappingUpdated', { name: saved.accountName })
        : t('bankSync.mappingCreated', {
            gateway: saved.gateway || t('accountType.BANK'),
            name: saved.accountName,
          }),
      variant: 'success',
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? t('bankSync.modalEditTitle') : t('bankSync.modalCreateTitle')}
      description={
        isEditing
          ? t('bankSync.modalEditDesc')
          : t('bankSync.modalCreateDesc')
      }
      isDirty={isDirty}
      size="md"
      footer={({ requestClose }) => (
        <div className="flex w-full items-center justify-end gap-2">
          <Button
            variant="secondary"
            size="md"
            disabled={isSubmitting}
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
          >
            {isEditing ? t('bankSync.saveMapping') : t('bankSync.linkAccount')}
          </Button>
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

        {open && (
          <MappingFormBody
            key={mapping ? `edit-mapping-${mapping.id}` : 'create-mapping'}
            formId={formId}
            mapping={mapping}
            accounts={accounts}
            existingMappings={existingMappings}
            allowRemoteFetch={allowRemoteFetch}
            onDirtyChange={setIsDirty}
            onPendingChange={setIsSubmitting}
            onError={setSubmitError}
            onSuccess={handleSuccess}
          />
        )}
      </div>
    </Modal>
  );
}
