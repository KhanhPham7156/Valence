import { useEffect, useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { AlertCircle } from 'lucide-react';
import { Button, Input, Modal, Select } from '@/components/ui';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { useToastStore } from '@/stores/toastStore';
import type {
  Account,
  Category,
  RecurringFrequency,
  RecurringTransaction,
} from '@/types/domain';
import { recurringApi } from '../api/recurringApi';
import {
  RECURRING_FREQUENCIES,
  recurringFormSchema,
  toCreateRecurringPayload,
  toUpdateRecurringPayload,
  type RecurringFormInput,
  type RecurringFormOutput,
} from '../utils/recurringUtils';

export interface RecurringModalProps {
  open: boolean;
  onClose: () => void;
  editingItem?: RecurringTransaction | null;
  accounts: readonly Account[];
  categories: readonly Category[];
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function flattenCategories(
  categories: readonly Category[],
): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [];
  for (const cat of categories) {
    options.push({
      value: String(cat.id),
      label: `${cat.name} (${cat.type})`,
    });
    if (cat.subcategories && cat.subcategories.length > 0) {
      for (const sub of cat.subcategories) {
        options.push({
          value: String(sub.id),
          label: `↳ ${sub.name} (${sub.type})`,
        });
      }
    }
  }
  return options;
}

export function RecurringModal({
  open,
  onClose,
  editingItem,
  accounts,
  categories,
}: RecurringModalProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const formId = useId();
  const [serverError, setServerError] = useState<string | null>(null);

  const isEdit = Boolean(editingItem);

  const accountOptions = useMemo(
    () =>
      accounts.map((acc) => ({
        value: String(acc.id),
        label: `${acc.name} (${acc.currencyCode})`,
      })),
    [accounts],
  );

  const categoryOptions = useMemo(
    () => flattenCategories(categories),
    [categories],
  );

  const frequencyLabelMap: Record<RecurringFrequency, string> = useMemo(
    () => ({
      DAILY: t('recurring.freqDaily'),
      WEEKLY: t('recurring.freqWeekly'),
      MONTHLY: t('recurring.freqMonthly'),
      YEARLY: t('recurring.freqYearly'),
    }),
    [t],
  );

  const frequencyOptions = useMemo(
    () =>
      RECURRING_FREQUENCIES.map((freq) => ({
        value: freq,
        label: frequencyLabelMap[freq],
      })),
    [frequencyLabelMap],
  );

  const defaultValues = useMemo<RecurringFormInput>(() => {
    if (editingItem) {
      return {
        accountId: String(editingItem.accountId),
        categoryId: String(editingItem.categoryId),
        amount: String(editingItem.amount),
        currencyCode: editingItem.currencyCode ?? '',
        merchant: editingItem.merchant ?? '',
        location: editingItem.location ?? '',
        description: editingItem.description ?? '',
        frequency: editingItem.frequency,
        startDate: editingItem.startDate ?? '',
        endDate: editingItem.endDate ?? '',
        nextExecutionDate: editingItem.nextExecutionDate ?? '',
        isActive: editingItem.isActive,
      };
    }

    const firstAccount = accounts[0];
    const firstCategory = categoryOptions[0];
    return {
      accountId: firstAccount ? String(firstAccount.id) : '',
      categoryId: firstCategory ? firstCategory.value : '',
      amount: '',
      currencyCode: firstAccount?.currencyCode ?? '',
      merchant: '',
      location: '',
      description: '',
      frequency: 'MONTHLY',
      startDate: getTodayIso(),
      endDate: '',
      nextExecutionDate: '',
      isActive: true,
    };
  }, [accounts, categoryOptions, editingItem]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<RecurringFormInput, unknown, RecurringFormOutput>({
    resolver: zodResolver(recurringFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues,
  });

  useEffect(() => {
    if (open) {
      setServerError(null);
      reset(defaultValues);
    }
  }, [open, defaultValues, reset]);

  const saveMutation = useMutation({
    mutationFn: async (values: RecurringFormOutput) => {
      if (editingItem) {
        return recurringApi.updateRecurringTransaction(
          editingItem.id,
          toUpdateRecurringPayload(values),
        );
      }
      return recurringApi.createRecurringTransaction(
        toCreateRecurringPayload(values),
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['recurring-transactions'],
      });
      showToast({
        message: isEdit
          ? t('recurring.updatedToast')
          : t('recurring.createdToast'),
        variant: 'success',
      });
      onClose();
    },
    onError: (error) => {
      setServerError(extractApiErrorMessage(error, t('recurring.saveError')));
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      isDirty={isDirty}
      size="lg"
      title={isEdit ? t('recurring.editTitle') : t('recurring.createTitle')}
      description={
        isEdit ? t('recurring.editSubtitle') : t('recurring.createSubtitle')
      }
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saveMutation.isPending}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={saveMutation.isPending}
          >
            {isEdit ? t('common.saveChanges') : t('recurring.createBtn')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={handleSubmit((data) => {
          setServerError(null);
          saveMutation.mutate(data);
        })}
        className="space-y-4"
      >
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-expense-subtle px-3.5 py-2.5 text-sm text-expense"
          >
            <AlertCircle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>{serverError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label={t('recurring.accountLabel')}
            required
            options={accountOptions}
            error={errors.accountId?.message}
            {...register('accountId')}
          />
          <Select
            label={t('recurring.categoryLabel')}
            required
            options={categoryOptions}
            error={errors.categoryId?.message}
            {...register('categoryId')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label={t('recurring.amountLabel')}
            required
            inputMode="decimal"
            placeholder="500000.00"
            className="mono-num"
            error={errors.amount?.message}
            {...register('amount')}
          />
          <Select
            label={t('recurring.frequencyLabel')}
            required
            options={frequencyOptions}
            error={errors.frequency?.message}
            {...register('frequency')}
          />
          <Input
            label={t('common.currency')}
            placeholder="VND"
            maxLength={3}
            className="mono-num uppercase"
            error={errors.currencyCode?.message}
            {...register('currencyCode')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={t('recurring.startDateLabel')}
            type="date"
            error={errors.startDate?.message}
            {...register('startDate')}
          />
          <Input
            label={t('recurring.endDateLabel')}
            type="date"
            error={errors.endDate?.message}
            {...register('endDate')}
          />
        </div>

        {isEdit && (
          <Input
            label={t('recurring.nextExecutionDateLabel')}
            type="date"
            error={errors.nextExecutionDate?.message}
            {...register('nextExecutionDate')}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={t('recurring.merchantLabel')}
            placeholder={t('recurring.merchantPlaceholder')}
            error={errors.merchant?.message}
            {...register('merchant')}
          />
          <Input
            label={t('recurring.locationLabel')}
            placeholder={t('recurring.locationPlaceholder')}
            error={errors.location?.message}
            {...register('location')}
          />
        </div>

        <Input
          label={t('recurring.descriptionLabel')}
          placeholder={t('recurring.descriptionPlaceholder')}
          error={errors.description?.message}
          {...register('description')}
        />

        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            className="size-4 rounded border-border accent-accent"
            {...register('isActive')}
          />
          <span>{t('recurring.isActiveLabel')}</span>
        </label>
      </form>
    </Modal>
  );
}
