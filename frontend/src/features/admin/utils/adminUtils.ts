import { z } from 'zod';
import type {
  AdminCategory,
  AdminUser,
  CategoryType,
  SecurityAuditEventType,
} from '../../../types/domain.ts';

export const SECURITY_AUDIT_EVENT_TYPES: readonly SecurityAuditEventType[] = [
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'ACCOUNT_LOCKED',
  'LOGOUT',
  'SESSION_REVOKED',
  'PASSWORD_CHANGED',
  'EMAIL_VERIFIED',
  'PASSWORD_RESET_REQUESTED',
  'PASSWORD_RESET_COMPLETED',
  'ADMIN_USER_DISABLED',
  'ADMIN_USER_ENABLED',
  'ADMIN_USER_UNLOCKED',
  'ADMIN_USER_DELETED',
  'ADMIN_USER_RESTORED',
  'SEPAY_WEBHOOK_AUTH_FAILED',
];

export type AdminUserStatusFilter = 'ALL' | 'ACTIVE' | 'DISABLED';

export interface FlattenedAdminCategory {
  category: AdminCategory;
  depth: 0 | 1;
  parentName: string | null;
}

export const adminCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required')
    .max(100, 'Category name must not exceed 100 characters'),
  type: z.enum(['INCOME', 'EXPENSE']),
  parent_category_id: z.number().int().positive().nullable().optional(),
  icon: z
    .string()
    .trim()
    .max(50, 'Icon name must not exceed 50 characters')
    .optional()
    .or(z.literal('')),
  color: z
    .string()
    .trim()
    .max(7, 'Color code must not exceed 7 characters')
    .refine(
      (value) => value === '' || /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(value),
      'Color must be a valid hex code (e.g. #2563EB)',
    )
    .optional()
    .or(z.literal('')),
});

export type AdminCategoryFormValues = z.infer<typeof adminCategorySchema>;

export const restoreUserIdSchema = z.object({
  userId: z
    .union([z.number(), z.string()])
    .transform((value) => (typeof value === 'string' ? value.trim() : String(value)))
    .refine((value) => /^\d+$/.test(value), 'Enter a valid positive integer user ID')
    .transform((value) => Number(value))
    .refine(
      (value) => Number.isSafeInteger(value) && value > 0,
      'User ID must be a positive integer',
    ),
});

export type RestoreUserIdFormInput = z.input<typeof restoreUserIdSchema>;
export type RestoreUserIdFormOutput = z.output<typeof restoreUserIdSchema>;

export function filterAdminUsers(
  users: readonly AdminUser[],
  search: string,
  statusFilter: AdminUserStatusFilter,
): AdminUser[] {
  const normalizedSearch = search.trim().toLowerCase();

  return users.filter((user) => {
    if (statusFilter === 'ACTIVE' && !user.isActive) {
      return false;
    }
    if (statusFilter === 'DISABLED' && user.isActive) {
      return false;
    }

    if (!normalizedSearch) {
      return true;
    }

    const haystacks = [
      String(user.id),
      user.username,
      user.email,
      user.fullName ?? '',
      user.role,
    ];

    return haystacks.some((value) =>
      value.toLowerCase().includes(normalizedSearch),
    );
  });
}

export function flattenAdminCategories(
  categories: readonly AdminCategory[],
): FlattenedAdminCategory[] {
  const result: FlattenedAdminCategory[] = [];
  const seenIds = new Set<number>();

  const visit = (
    items: readonly AdminCategory[],
    depth: 0 | 1,
    parentName: string | null,
  ) => {
    for (const item of items) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        result.push({
          category: item,
          depth,
          parentName,
        });
      }
      if (item.subcategories && item.subcategories.length > 0) {
        visit(item.subcategories, 1, item.name);
      }
    }
  };

  visit(categories, 0, null);
  return result;
}

function collectAllIdsRecursive(
  categories: readonly AdminCategory[],
  target: Set<number>,
): void {
  for (const category of categories) {
    target.add(category.id);
    if (category.subcategories && category.subcategories.length > 0) {
      collectAllIdsRecursive(category.subcategories, target);
    }
  }
}

export function collectDeletedCategoryIds(
  allCategories: readonly AdminCategory[],
  activeCategories: readonly AdminCategory[],
): Set<number> {
  const activeIds = new Set<number>();
  collectAllIdsRecursive(activeCategories, activeIds);

  const allIds = new Set<number>();
  collectAllIdsRecursive(allCategories, allIds);

  const deletedIds = new Set<number>();
  for (const id of allIds) {
    if (!activeIds.has(id)) {
      deletedIds.add(id);
    }
  }
  return deletedIds;
}

export function getEligibleAdminParentCategories(
  categories: readonly AdminCategory[],
  type: CategoryType,
  editingCategory?: AdminCategory | null,
  deletedIds?: ReadonlySet<number>,
): AdminCategory[] {
  const flattened = flattenAdminCategories(categories).map((entry) => entry.category);

  if (editingCategory) {
    const hasSubcategories =
      (editingCategory.subcategories?.length ?? 0) > 0 ||
      flattened.some(
        (item) =>
          item.parentId === editingCategory.id &&
          !(deletedIds?.has(item.id) ?? false),
      );
    if (hasSubcategories) {
      return [];
    }
  }

  return flattened.filter((item) => {
    if (item.parentId !== null) {
      return false;
    }
    if (item.type !== type) {
      return false;
    }
    if (deletedIds?.has(item.id)) {
      return false;
    }
    if (editingCategory && item.id === editingCategory.id) {
      return false;
    }
    return true;
  });
}
