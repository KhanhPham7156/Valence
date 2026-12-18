import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Category } from '../../../types/domain';
import {
  canModifyCategory,
  categoryFormSchema,
  categoryToFormValues,
  toCreateCategoryRequest,
  toUpdateCategoryRequest,
} from './categorySchema.ts';

function makeCategory(overrides: Partial<Category>): Category {
  return {
    id: 1,
    userId: 1,
    name: 'Food',
    type: 'EXPENSE',
    icon: 'restaurant-outline',
    color: '#EF4444',
    isDefault: false,
    parentId: null,
    subcategories: [],
    createdAt: '2026-12-01T00:00:00',
    updatedAt: '2026-12-01T00:00:00',
    ...overrides,
  };
}

describe('categorySchema', () => {
  it('validates and maps CreateCategoryRequest and UpdateCategoryRequest with parent_category_id', () => {
    const parsed = categoryFormSchema.parse({
      name: '  Coffee & Tea  ',
      type: 'EXPENSE',
      parentCategoryId: 4,
      icon: 'cafe-outline',
      color: '#F59E0B',
    });

    assert.deepEqual(toCreateCategoryRequest(parsed), {
      name: 'Coffee & Tea',
      type: 'EXPENSE',
      parent_category_id: 4,
      icon: 'cafe-outline',
      color: '#F59E0B',
    });

    assert.deepEqual(toUpdateCategoryRequest(parsed), {
      name: 'Coffee & Tea',
      type: 'EXPENSE',
      parent_category_id: 4,
      icon: 'cafe-outline',
      color: '#F59E0B',
    });
  });

  it('maps null parentCategoryId cleanly for top-level categories', () => {
    const parsed = categoryFormSchema.parse({
      name: 'Freelance',
      type: 'INCOME',
      parentCategoryId: null,
      icon: '',
      color: '',
    });

    assert.deepEqual(toCreateCategoryRequest(parsed), {
      name: 'Freelance',
      type: 'INCOME',
      parent_category_id: null,
    });
  });

  it('rejects blank name and invalid hex color', () => {
    const result = categoryFormSchema.safeParse({
      name: '   ',
      type: 'EXPENSE',
      parentCategoryId: null,
      color: 'not-a-hex',
    });

    assert.equal(result.success, false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join('.'));
      assert.ok(paths.includes('name'));
      assert.ok(paths.includes('color'));
    }
  });

  it('protects system default categories from modification and maps DTO to form values', () => {
    const defaultCat = makeCategory({ id: 1, isDefault: true, userId: null });
    const customCat = makeCategory({ id: 2, isDefault: false, parentId: 1 });

    assert.equal(canModifyCategory(defaultCat), false);
    assert.equal(canModifyCategory(customCat), true);

    assert.deepEqual(categoryToFormValues(customCat), {
      name: 'Food',
      type: 'EXPENSE',
      parentCategoryId: 1,
      icon: 'restaurant-outline',
      color: '#EF4444',
    });
  });
});
