import { useEffect, useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Button, Input, Modal, Select } from '@/components/ui';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { useToastStore } from '@/stores/toastStore';
import type {
  AdminCategory,
  CategoryType,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '@/types/domain';
import { adminApi } from '../api/adminApi';
import {
  adminCategorySchema,
  flattenAdminCategories,
  getEligibleAdminParentCategories,
  type AdminCategoryFormValues,
} from '../utils/adminUtils';

export interface AdminCategoryModalProps {
  open: boolean;
  editingCategory: AdminCategory | null;
  initialParent: AdminCategory | null;
  activeCategories: readonly AdminCategory[];
  deletedCategoryIds: ReadonlySet<number>;
  onClose: () => void;
}

export function AdminCategoryModal({
  open,
  editingCategory,
  initialParent,
  activeCategories,
  deletedCategoryIds,
  onClose,
}: AdminCategoryModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isEditing = editingCategory !== null;
  const isEditingSubcategory = Boolean(
    editingCategory && editingCategory.parentId !== null,
  );
  const isAddingSubcategory = !isEditing && initialParent !== null;

  const hasActiveChildren = useMemo(() => {
    if (!editingCategory) return false;
    const flat = flattenAdminCategories(activeCategories).map(
      (entry) => entry.category,
    );
    return flat.some(
      (item) =>
        item.parentId === editingCategory.id &&
        !deletedCategoryIds.has(item.id),
    );
  }, [editingCategory, activeCategories, deletedCategoryIds]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<AdminCategoryFormValues>({
    resolver: zodResolver(adminCategorySchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      name: '',
      type: 'EXPENSE',
      parent_category_id: null,
      icon: '',
      color: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);

    if (editingCategory) {
      reset({
        name: editingCategory.name,
        type: editingCategory.type,
        parent_category_id: editingCategory.parentId ?? null,
        icon: editingCategory.icon ?? '',
        color: editingCategory.color ?? '',
      });
    } else if (initialParent) {
      reset({
        name: '',
        type: initialParent.type,
        parent_category_id: initialParent.id,
        icon: '',
        color: initialParent.color ?? '',
      });
    } else {
      reset({
        name: '',
        type: 'EXPENSE',
        parent_category_id: null,
        icon: '',
        color: '',
      });
    }
  }, [open, editingCategory, initialParent, reset]);

  const watchedType: CategoryType = useWatch({
    control,
    name: 'type',
    defaultValue: 'EXPENSE',
  });

  const watchedParentId = useWatch({
    control,
    name: 'parent_category_id',
    defaultValue: null,
  });

  const eligibleParents = useMemo(
    () =>
      getEligibleAdminParentCategories(
        activeCategories,
        watchedType,
        editingCategory,
        deletedCategoryIds,
      ),
    [activeCategories, watchedType, editingCategory, deletedCategoryIds],
  );

  // Keep parent_category_id aligned with watchedType
  useEffect(() => {
    if (!open || isAddingSubcategory) return;
    if (watchedParentId === null || watchedParentId === undefined) {
      if (isEditingSubcategory && eligibleParents.length > 0) {
        setValue('parent_category_id', eligibleParents[0].id, {
          shouldDirty: false,
        });
      }
      return;
    }

    const stillValid = eligibleParents.some(
      (parent) => parent.id === watchedParentId,
    );
    if (!stillValid) {
      setValue(
        'parent_category_id',
        isEditingSubcategory ? (eligibleParents[0]?.id ?? null) : null,
        { shouldDirty: true },
      );
    }
  }, [
    open,
    isAddingSubcategory,
    isEditingSubcategory,
    watchedParentId,
    eligibleParents,
    setValue,
  ]);

  const saveMutation = useMutation({
    mutationFn: async (values: AdminCategoryFormValues) => {
      const normalizedIcon = values.icon?.trim() || undefined;
      const normalizedColor = values.color?.trim() || undefined;

      if (editingCategory) {
        const payload: UpdateCategoryRequest = {
          name: values.name,
          type: values.type,
          parent_category_id: isEditingSubcategory
            ? values.parent_category_id ?? editingCategory.parentId
            : (values.parent_category_id ?? null),
          icon: normalizedIcon,
          color: normalizedColor,
        };
        return adminApi.updateCategory(editingCategory.id, payload);
      }

      const payload: CreateCategoryRequest = {
        name: values.name,
        type: values.type,
        parent_category_id: values.parent_category_id ?? null,
        icon: normalizedIcon,
        color: normalizedColor,
      };
      return adminApi.createCategory(payload);
    },
    onSuccess: async (saved) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] }),
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
      ]);
      showToast({
        message: editingCategory
          ? t('admin.categoryUpdatedToast', { name: saved.name })
          : t('admin.categoryCreatedToast', { name: saved.name }),
        variant: 'success',
      });
      onClose();
    },
    onError: (error) => {
      setSubmitError(
        extractApiErrorMessage(error, t('admin.categorySaveError')),
      );
    },
  });

  const handleFormSubmit = handleSubmit((values) => {
    if (isEditingSubcategory && !values.parent_category_id) {
      setError('parent_category_id', {
        message: t('admin.selectParentError'),
      });
      return;
    }
    setSubmitError(null);
    saveMutation.mutate(values);
  });

  const typeDisabled =
    isAddingSubcategory || (isEditing && hasActiveChildren);
  const parentDisabled =
    isAddingSubcategory || (isEditing && hasActiveChildren);

  const modalTitle = editingCategory
    ? t('admin.editDefaultCategory')
    : initialParent
      ? t('categories.modalAddSubTitle', { name: initialParent.name })
      : t('admin.newDefaultCategory');

  return (
    <Modal
      open={open}
      onClose={() => {
        if (saveMutation.isPending) return;
        onClose();
      }}
      isDirty={isDirty}
      size="md"
      title={modalTitle}
      description={t('admin.defaultCategoryModalDesc')}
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
            loading={saveMutation.isPending}
          >
            {editingCategory ? t('common.saveChanges') : t('categories.createCategory')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={handleFormSubmit}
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

        <Input
          label={t('categories.categoryName')}
          required
          placeholder="e.g. Dining & Coffee"
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={t('common.type')}
            required
            disabled={typeDisabled}
            hint={
              isAddingSubcategory
                ? t('admin.subTypeMustMatch')
                : isEditing && hasActiveChildren
                  ? t('admin.hasSubsCannotChangeType')
                  : undefined
            }
            error={errors.type?.message}
            options={[
              { value: 'EXPENSE', label: t('common.expense') },
              { value: 'INCOME', label: t('common.income') },
            ]}
            {...register('type')}
          />

          <Controller
            control={control}
            name="parent_category_id"
            render={({ field }) => (
              <Select
                label={t('categories.parentCategory')}
                disabled={parentDisabled}
                value={field.value === null || field.value === undefined ? '' : String(field.value)}
                onChange={(event) => {
                  const raw = event.target.value;
                  field.onChange(raw === '' ? null : Number(raw));
                }}
                onBlur={field.onBlur}
                error={errors.parent_category_id?.message}
                hint={
                  isEditingSubcategory
                    ? t('categories.parentSubMoveHint')
                    : isEditing && hasActiveChildren
                      ? t('admin.rootHasSubsCannotNest')
                      : t('admin.parentRootOrActiveHint')
                }
              >
                {!isEditingSubcategory && (
                  <option value="">{t('categories.noneRoot')}</option>
                )}
                {eligibleParents.map((parent) => (
                  <option key={parent.id} value={String(parent.id)}>
                    {parent.name}
                  </option>
                ))}
              </Select>
            )}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t('categories.iconName')}
            placeholder="e.g. utensils"
            hint={t('admin.iconHint')}
            error={errors.icon?.message}
            {...register('icon')}
          />
          <Input
            label={t('admin.colorHexLabel')}
            placeholder="e.g. #2563EB"
            className="mono-num"
            hint={t('admin.colorHexHint')}
            error={errors.color?.message}
            {...register('color')}
          />
        </div>
      </form>
    </Modal>
  );
}
