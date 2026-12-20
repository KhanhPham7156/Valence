import { useEffect, useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Lock, Trash2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { useToastStore } from '@/stores/toastStore';
import type { Category, CategoryType } from '@/types/domain';
import { categoriesApi } from '../api/categoriesApi';
import {
  categoryFormSchema,
  countSubcategories,
  getEligibleParentCategories,
  type CategoryFormValues,
} from '../utils/categoryUtils';

const CATEGORY_COLOR_SWATCHES = [
  '#047857',
  '#1D4ED8',
  '#B45309',
  '#B91C1C',
  '#6D28D9',
  '#0F766E',
];

export interface CategoryModalProps {
  open: boolean;
  category: Category | null;
  defaultType: CategoryType;
  initialParentCategory?: Category | null;
  initialConfirmDelete?: boolean;
  allCategories: readonly Category[];
  onClose: () => void;
}

export function CategoryModal({
  open,
  category,
  defaultType,
  initialParentCategory = null,
  initialConfirmDelete = false,
  allCategories,
  onClose,
}: CategoryModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const isEditing = category !== null;
  const isEditingSubcategory = isEditing && category.parentId !== null;
  const subcategoryCount = useMemo(
    () => (category ? countSubcategories(category, allCategories) : 0),
    [category, allCategories],
  );
  const hasSubcategories = isEditing && subcategoryCount > 0;

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const initialValues = useMemo<CategoryFormValues>(() => {
    if (category) {
      return {
        name: category.name,
        type: category.type,
        parent_category_id: category.parentId,
        icon: category.icon ?? '',
        color: category.color ?? '',
      };
    }

    return {
      name: '',
      type: initialParentCategory?.type ?? defaultType,
      parent_category_id: initialParentCategory?.id ?? null,
      icon: '',
      color: '#047857',
    };
  }, [category, defaultType, initialParentCategory]);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: initialValues,
  });

  useEffect(() => {
    if (open) {
      reset(initialValues);
      setSubmitError(null);
      setConfirmingDelete(Boolean(category && initialConfirmDelete));
    }
  }, [open, initialValues, reset, category, initialConfirmDelete]);

  const watchedType = useWatch({ control, name: 'type' }) ?? defaultType;
  const watchedParentId = useWatch({ control, name: 'parent_category_id' });
  const watchedColor = useWatch({ control, name: 'color' }) ?? '';

  const eligibleParents = useMemo(
    () => getEligibleParentCategories(allCategories, watchedType, category),
    [allCategories, watchedType, category],
  );

  const parentSelectOptions = useMemo(() => {
    const parentItems = eligibleParents.map((parent) => ({
      value: String(parent.id),
      label: parent.isDefault
        ? t('categories.defaultSuffix', { name: parent.name })
        : parent.name,
    }));

    // Backend PATCH treats parentCategoryId === null as "keep existing parent"
    // so existing subcategories cannot be un-nested to root.
    if (isEditingSubcategory) {
      return parentItems;
    }

    return [{ value: '', label: t('categories.noneRoot') }, ...parentItems];
  }, [eligibleParents, isEditingSubcategory, t]);

  const invalidateCategoryQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: CategoryFormValues) => {
      if (category) {
        return categoriesApi.updateCategory(category.id, {
          name: values.name,
          type: hasSubcategories ? category.type : values.type,
          parent_category_id: hasSubcategories
            ? null
            : (values.parent_category_id ?? null),
          icon: values.icon ?? '',
          color: values.color ?? '',
        });
      }

      return categoriesApi.createCategory({
        name: values.name,
        type: values.type,
        parent_category_id: values.parent_category_id ?? null,
        icon: values.icon || undefined,
        color: values.color || undefined,
      });
    },
    onSuccess: async (saved) => {
      await invalidateCategoryQueries();
      showToast({
        message: isEditing
          ? t('categories.updated', { name: saved.name })
          : t('categories.created', { name: saved.name }),
        variant: 'success',
      });
      onClose();
    },
    onError: (error) => {
      setSubmitError(
        extractApiErrorMessage(
          error,
          isEditing ? t('categories.updateError') : t('categories.createError'),
        ),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => categoriesApi.deleteCategory(id),
    onSuccess: async () => {
      await invalidateCategoryQueries();
      showToast({
        message: t('categories.deleted', { name: category?.name ?? '' }),
        variant: 'info',
      });
      onClose();
    },
    onError: (error) => {
      setSubmitError(
        extractApiErrorMessage(error, t('categories.deleteError')),
      );
      setConfirmingDelete(false);
    },
  });

  const busy = saveMutation.isPending || deleteMutation.isPending;

  const handleTypeChange = (nextType: CategoryType) => {
    setValue('type', nextType, { shouldDirty: true, shouldValidate: true });
    if (isEditingSubcategory) {
      const nextEligible = getEligibleParentCategories(
        allCategories,
        nextType,
        category,
      );
      setValue('parent_category_id', nextEligible[0]?.id ?? null, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } else {
      setValue('parent_category_id', null, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isEditing
          ? t('categories.modalEditTitle')
          : initialParentCategory
            ? t('categories.modalAddSubTitle', { name: initialParentCategory.name })
            : t('categories.modalAddTitle')
      }
      description={
        isEditing ? t('categories.modalEditDesc') : t('categories.modalAddDesc')
      }
      isDirty={isDirty}
      size="md"
      footer={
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
              onClick={onClose}
            >
              {t('common.cancel')}
            </Button>
            {(!isEditing || !category.isDefault) && (
              <Button
                type="submit"
                form={formId}
                variant="primary"
                size="md"
                loading={saveMutation.isPending}
                disabled={deleteMutation.isPending}
              >
                {isEditing ? t('common.saveChanges') : t('categories.createCategory')}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={handleSubmit((values) => {
          setSubmitError(null);
          saveMutation.mutate(values);
        })}
        className="space-y-4"
      >
        {submitError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-expense-subtle px-3.5 py-2.5 text-sm text-expense"
          >
            {submitError}
          </div>
        )}

        {isEditing && confirmingDelete && category && (
          <div
            role="alertdialog"
            aria-label={t('categories.deleteConfirmTitle', { name: category.name })}
            className="flex flex-col gap-3 rounded-md border border-destructive/40 bg-expense-subtle p-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5 text-sm text-foreground">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-expense"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  {t('categories.deleteConfirmTitle', { name: category.name })}
                </p>
                {subcategoryCount > 0 ? (
                  <p className="text-xs text-expense font-medium">
                    {t(
                      subcategoryCount === 1
                        ? 'categories.deleteCascadeWarningSingular'
                        : 'categories.deleteCascadeWarningPlural',
                      { count: subcategoryCount },
                    )}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {t('categories.deleteSoftDesc')}
                  </p>
                )}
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
                onClick={() => deleteMutation.mutate(category.id)}
              >
                {t('common.confirmDelete')}
              </Button>
            </div>
          </div>
        )}

        <Input
          label={t('categories.categoryName')}
          required
          placeholder={t('categories.categoryNamePlaceholder')}
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label={t('categories.categoryType')}
            required
            disabled={hasSubcategories}
            value={watchedType}
            onChange={(event) =>
              handleTypeChange(event.target.value as CategoryType)
            }
            error={errors.type?.message}
            hint={hasSubcategories ? t('categories.lockedHasSubs') : undefined}
            options={[
              { value: 'EXPENSE', label: t('common.expense') },
              { value: 'INCOME', label: t('common.income') },
            ]}
          />

          <Select
            label={t('categories.parentCategory')}
            disabled={hasSubcategories || parentSelectOptions.length === 0}
            value={
              watchedParentId === null || watchedParentId === undefined
                ? ''
                : String(watchedParentId)
            }
            onChange={(event) => {
              const raw = event.target.value;
              setValue(
                'parent_category_id',
                raw === '' ? null : Number(raw),
                { shouldDirty: true, shouldValidate: true },
              );
            }}
            error={errors.parent_category_id?.message}
            hint={
              hasSubcategories
                ? t('categories.parentCannotNest')
                : isEditingSubcategory
                  ? t('categories.parentSubMoveHint')
                  : t('categories.parentOptionalHint')
            }
            options={parentSelectOptions}
          />
        </div>

        {hasSubcategories && (
          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/35 px-3 py-2 text-xs text-muted-foreground">
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {t(
                subcategoryCount === 1
                  ? 'categories.lockedBannerSingular'
                  : 'categories.lockedBannerPlural',
                { count: subcategoryCount },
              )}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={t('categories.iconName')}
            placeholder={t('categories.iconPlaceholder')}
            error={errors.icon?.message}
            {...register('icon')}
          />

          <div>
            <Input
              label={t('categories.color')}
              placeholder="#047857"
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
              {CATEGORY_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={t('accounts.selectColorAria', { color: swatch })}
                  onClick={() =>
                    setValue('color', swatch, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  className="size-6 rounded-full border border-border cursor-pointer transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
