import { useEffect, useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Scale } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { formatMoney, formatSignedMoney } from '@/lib/money';
import { useToastStore } from '@/stores/toastStore';
import { bankMappingsApi } from '../api';
import type { BankAccountMapping } from '../types';
import {
  computeBalanceDiscrepancy,
  formatSyncTimestamp,
  invalidateBankSyncQueries,
  reconcileBalanceFormSchema,
  type ReconcileBalanceFormValues,
} from '../utils';

export interface ReconcileBalanceModalProps {
  open: boolean;
  mapping: BankAccountMapping | null;
  onClose: () => void;
}

interface ReconcileFormBodyProps {
  formId: string;
  mapping: BankAccountMapping;
  onDirtyChange: (dirty: boolean) => void;
  onError: (message: string | null) => void;
  onSuccess: (updated: BankAccountMapping) => void;
}

function ReconcileFormBody({
  formId,
  mapping,
  onDirtyChange,
  onError,
  onSuccess,
}: ReconcileFormBodyProps) {
  const { t } = useTranslation();
  const currency = mapping.accountCurrencyCode || 'VND';
  const discrepancyInfo = useMemo(
    () =>
      computeBalanceDiscrepancy(
        mapping.lastReportedBalance,
        mapping.accountCurrentBalance,
      ),
    [mapping.lastReportedBalance, mapping.accountCurrentBalance],
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ReconcileBalanceFormValues>({
    resolver: zodResolver(reconcileBalanceFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      actualBalance: '',
    },
  });

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const sepayMutation = useMutation({
    mutationFn: () => bankMappingsApi.reconcileBalance(mapping.id, {}),
    onSuccess,
    onError: (error) => {
      onError(
        extractApiErrorMessage(error, t('bankSync.reconcileSepayError')),
      );
    },
  });

  const manualMutation = useMutation({
    mutationFn: (actualBalance: string) =>
      bankMappingsApi.reconcileBalance(mapping.id, { actualBalance }),
    onSuccess,
    onError: (error) => {
      onError(
        extractApiErrorMessage(error, t('bankSync.reconcileManualError')),
      );
    },
  });

  const busy = sepayMutation.isPending || manualMutation.isPending;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-muted/25 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">
            {mapping.accountName}
          </span>
          {discrepancyInfo ? (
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
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {t('bankSync.valenceCurrentBalance')}
            </p>
            <p className="mono-num mt-0.5 text-lg font-bold text-foreground">
              {formatMoney(mapping.accountCurrentBalance, currency)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {t('bankSync.sepayReportedBalance')}
            </p>
            {mapping.lastReportedBalance !== null ? (
              <>
                <p className="mono-num mt-0.5 text-lg font-bold text-foreground">
                  {formatMoney(mapping.lastReportedBalance, currency)}
                </p>
                {mapping.lastReportedBalanceAt && (
                  <p className="text-[11px] text-muted-foreground">
                    {t('bankSync.asOf', {
                      time: formatSyncTimestamp(mapping.lastReportedBalanceAt),
                    })}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-0.5 text-sm text-muted-foreground">
                {t('bankSync.notReportedByBank')}
              </p>
            )}
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {t('bankSync.reconcileExplain')}
      </p>

      {mapping.lastReportedBalance !== null && (
        <div className="rounded-lg border border-border bg-card p-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              {t('bankSync.useSepayTitle')}
            </p>
            <p className="mono-num text-xs text-muted-foreground">
              {t('bankSync.targetLabel', {
                amount: formatMoney(mapping.lastReportedBalance, currency),
              })}
            </p>
          </div>
          <Button
            type="button"
            variant={discrepancyInfo?.hasDiscrepancy ? 'primary' : 'secondary'}
            size="sm"
            loading={sepayMutation.isPending}
            disabled={busy}
            leftIcon={<Scale className="size-3.5" />}
            onClick={() => {
              onError(null);
              sepayMutation.mutate();
            }}
          >
            {t('bankSync.useSepayBtn')}
          </Button>
        </div>
      )}

      <form
        id={formId}
        noValidate
        onSubmit={handleSubmit((values) => {
          onError(null);
          manualMutation.mutate(values.actualBalance.trim());
        })}
        className="space-y-3 rounded-lg border border-border bg-card p-3.5"
      >
        <Input
          label={t('bankSync.manualBalanceLabel', { currency })}
          type="text"
          inputMode="decimal"
          placeholder={t('bankSync.manualBalancePlaceholder')}
          className="mono-num"
          hint={t('bankSync.manualBalanceHint')}
          error={errors.actualBalance?.message}
          disabled={busy}
          {...register('actualBalance')}
        />

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            loading={manualMutation.isPending}
            disabled={busy}
          >
            {t('bankSync.applyManualBalance')}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function ReconcileBalanceModal({
  open,
  mapping,
  onClose,
}: ReconcileBalanceModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const [isDirty, setIsDirty] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setIsDirty(false);
      setSubmitError(null);
    }
  }, [open, mapping?.id]);

  const handleSuccess = async (updated: BankAccountMapping) => {
    await invalidateBankSyncQueries(queryClient);
    const currency = updated.accountCurrencyCode || 'VND';
    showToast({
      message: t('bankSync.reconcileSuccess', {
        name: updated.accountName,
        amount: formatMoney(updated.accountCurrentBalance, currency),
      }),
      variant: 'success',
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('bankSync.reconcileTitle')}
      description={t('bankSync.reconcileDesc')}
      isDirty={isDirty}
      size="md"
      footer={({ requestClose }) => (
        <Button variant="secondary" size="md" onClick={requestClose}>
          {t('common.close')}
        </Button>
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

        {open && mapping && (
          <ReconcileFormBody
            key={`reconcile-${mapping.id}`}
            formId={formId}
            mapping={mapping}
            onDirtyChange={setIsDirty}
            onError={setSubmitError}
            onSuccess={handleSuccess}
          />
        )}
      </div>
    </Modal>
  );
}
