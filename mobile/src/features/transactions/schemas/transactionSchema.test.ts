import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Transaction } from '../../../types/domain';
import {
  toCreateTransactionRequest,
  toUpdateTransactionRequest,
  transactionFormSchema,
  transactionToFormValues,
} from './transactionSchema.ts';

describe('transactionSchema', () => {
  it('accepts valid decimal amount with commas and maps to CreateTransactionRequest', () => {
    const parsed = transactionFormSchema.parse({
      type: 'EXPENSE',
      amount: ' 1,250.50 ',
      accountId: 2,
      categoryId: 5,
      transactionDate: '2026-12-18',
      merchant: '  Whole Foods  ',
      location: '  HCMC  ',
      description: '  Weekly groceries  ',
    });

    const payload = toCreateTransactionRequest(parsed, 'USD');
    assert.deepEqual(payload, {
      accountId: 2,
      categoryId: 5,
      amount: '1250.5',
      currencyCode: 'USD',
      merchant: 'Whole Foods',
      location: 'HCMC',
      description: 'Weekly groceries',
      transactionDate: '2026-12-18',
    });
  });

  it('omits blank optional text fields in create and update requests', () => {
    const parsed = transactionFormSchema.parse({
      type: 'INCOME',
      amount: '5000000',
      accountId: 1,
      categoryId: 9,
      transactionDate: '2026-12-01',
      merchant: '   ',
      location: '',
      description: '   ',
    });

    assert.deepEqual(toCreateTransactionRequest(parsed), {
      accountId: 1,
      categoryId: 9,
      amount: '5000000',
      transactionDate: '2026-12-01',
    });

    assert.deepEqual(toUpdateTransactionRequest(parsed), {
      accountId: 1,
      categoryId: 9,
      amount: '5000000',
      transactionDate: '2026-12-01',
    });
  });

  it('rejects zero, negative, non-numeric, and >2 decimal place amounts', () => {
    const base = {
      type: 'EXPENSE' as const,
      accountId: 1,
      categoryId: 2,
      transactionDate: '2026-12-18',
    };

    for (const invalidAmount of ['', '0', '0.00', '-10', 'abc', '12.345', '0.001']) {
      const result = transactionFormSchema.safeParse({
        ...base,
        amount: invalidAmount,
      });
      assert.equal(
        result.success,
        false,
        `expected amount "${invalidAmount}" to be rejected`,
      );
    }
  });

  it('rejects missing account, missing category, and invalid calendar dates', () => {
    const result = transactionFormSchema.safeParse({
      type: 'EXPENSE',
      amount: '50',
      accountId: 0,
      categoryId: 0,
      transactionDate: '2026-02-30',
    });

    assert.equal(result.success, false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join('.'));
      assert.ok(paths.includes('accountId'));
      assert.ok(paths.includes('categoryId'));
      assert.ok(paths.includes('transactionDate'));
    }
  });

  it('converts an existing Transaction DTO into form defaults', () => {
    const tx: Transaction = {
      id: 11,
      userId: 1,
      accountId: 3,
      accountName: 'Checking',
      categoryId: 8,
      categoryName: 'Dining',
      categoryType: 'EXPENSE',
      receiptId: null,
      amount: '245000',
      currencyCode: 'VND',
      merchant: 'Pho 24',
      location: 'District 1',
      description: 'Lunch',
      transactionDate: '2026-12-15',
      createdAt: '2026-12-15T12:00:00',
      updatedAt: '2026-12-15T12:00:00',
    };

    assert.deepEqual(transactionToFormValues(tx), {
      type: 'EXPENSE',
      amount: '245000',
      accountId: 3,
      categoryId: 8,
      transactionDate: '2026-12-15',
      merchant: 'Pho 24',
      location: 'District 1',
      description: 'Lunch',
    });
  });
});
