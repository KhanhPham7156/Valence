import { z } from 'zod';

import type {
  Category,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '../../../types/domain';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required')
    .max(100, 'Category name must not exceed 100 characters'),
  type: z.enum(['EXPENSE', 'INCOME']),
  parentCategoryId: z.number().int().positive().nullable(),
  icon: z
    .string()
    .trim()
    .max(50, 'Icon name must not exceed 50 characters')
    .optional(),
  color: z
    .string()
    .trim()
    .refine(
      (val) => val.length === 0 || HEX_COLOR_RE.test(val),
      'Color must be a 6-digit hex code (e.g. #F59E0B)',
    )
    .optional(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

function buildCategoryPayload(
  values: CategoryFormValues,
): CreateCategoryRequest {
  const payload: CreateCategoryRequest = {
    name: values.name.trim(),
    type: values.type,
    parent_category_id: values.parentCategoryId ?? null,
  };

  const icon = values.icon?.trim();
  if (icon) {
    payload.icon = icon;
  }

  const color = values.color?.trim();
  if (color) {
    payload.color = color;
  }

  return payload;
}

export function toCreateCategoryRequest(
  values: CategoryFormValues,
): CreateCategoryRequest {
  return buildCategoryPayload(values);
}

export function toUpdateCategoryRequest(
  values: CategoryFormValues,
): UpdateCategoryRequest {
  return buildCategoryPayload(values);
}

export function canModifyCategory(category: Pick<Category, 'isDefault'>): boolean {
  return !category.isDefault;
}

export function categoryToFormValues(category: Category): CategoryFormValues {
  return {
    name: category.name,
    type: category.type,
    parentCategoryId: category.parentId ?? null,
    icon: category.icon ?? '',
    color: category.color ?? '',
  };
}
