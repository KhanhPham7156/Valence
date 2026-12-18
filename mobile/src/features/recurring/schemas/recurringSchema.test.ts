import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { RecurringTransaction } from '../../../types/domain';
import {
  recurringFormSchema,
  recurringToFormValues,
  toCreateRecurringRequest,
  toToggleRecurringActiveRequest,
  toUpdateRecurringRequest,
} from './recurringSchema.ts';

describe('recurringSchema', () => {
  it('validates and maps valid form values to CreateRecurringTransactionRequest', () => {
    const parsed = recurringFormSchema.parse({
      type: 'EXPENSE',
      accountId: 2,
      categoryId: 5,
      amount: ' 1,250.50 ',
      currencyCode: ' usd ',
      frequency: 'MONTHLY',
      startDate: '2026-12-01',
      endDate: '2027-12-01',
      merchant: '  Netflix  ',
      location: '  Online  ',
      description: '  Family subscription  ',
      isActive: true,
    });

    const payload = toCreateRecurringRequest(parsed);
    assert.deepEqual(payload, {
      accountId: 2,
      categoryId: 5,
      amount: '1250.5',
      currencyCode: 'USD',
      frequency: 'MONTHLY',
      startDate: '2026-12-01',
      endDate: '2027-12-01',
      merchant: 'Netflix',
      location: 'Online',
      description: 'Family subscription',
      isActive: true,
    });
  });

  it('uses fallback currencyCode and omits blank optional fields on create', () => {
    const parsed = recurringFormSchema.parse({
      type: 'INCOME',
      accountId: 1,
      categoryId: 9,
      amount: '25000000',
      currencyCode: '',
      frequency: 'MONTHLY',
      startDate: '',
      endDate: '',
      merchant: '   ',
      location: '',
      description: '   ',
      isActive: true,
    });

    assert.deepEqual(toCreateRecurringRequest(parsed, 'vnd'), {
      accountId: 1,
      categoryId: 9,
      amount: '25000000',
      currencyCode: 'VND',
      frequency: 'MONTHLY',
      isActive: true,
    });
  });

  it('serializes empty endDate as null in toUpdateRecurringRequest so clearing clears backend endDate', () => {
    const parsed = recurringFormSchema.parse({
      type: 'EXPENSE',
      accountId: 3,
      categoryId: 7,
      amount: '150000',
      frequency: 'WEEKLY',
      startDate: '2026-12-01',
      endDate: '   ',
      nextExecutionDate: '2026-12-08',
      merchant: '',
      location: '',
      description: '',
      isActive: true,
    });

    assert.deepEqual(toUpdateRecurringRequest(parsed, 'VND'), {
      accountId: 3,
      categoryId: 7,
      amount: '150000',
      currencyCode: 'VND',
      frequency: 'WEEKLY',
      startDate: '2026-12-01',
      endDate: null,
      nextExecutionDate: '2026-12-08',
      isActive: true,
    });
  });

  it('rejects invalid amounts, currency codes, missing selections, and invalid calendar dates', () => {
    const base = {
      type: 'EXPENSE' as const,
      accountId: 1,
      categoryId: 2,
      frequency: 'WEEKLY' as const,
      isActive: true,
    };

    for (const invalidAmount of ['', '0', '0.00', '-10', 'abc', '12.345', '12345678901234567']) {
      const result = recurringFormSchema.safeParse({
        ...base,
        amount: invalidAmount,
      });
      assert.equal(
        result.success,
        false,
        `expected amount "${invalidAmount}" to be rejected`,
      );
    }

    const badFields = recurringFormSchema.safeParse({
      type: 'EXPENSE',
      accountId: 0,
      categoryId: 0,
      amount: '100',
      currencyCode: 'US',
      frequency: 'MONTHLY',
      startDate: '2026-02-30',
      endDate: '2026-13-01',
      nextExecutionDate: '2026-04-31',
      isActive: true,
    });

    assert.equal(badFields.success, false);
    if (!badFields.success) {
      const paths = badFields.error.issues.map((issue) => issue.path.join('.'));
      assert.ok(paths.includes('accountId'));
      assert.ok(paths.includes('categoryId'));
      assert.ok(paths.includes('currencyCode'));
      assert.ok(paths.includes('startDate'));
      assert.ok(paths.includes('endDate'));
      assert.ok(paths.includes('nextExecutionDate'));
    }
  });

  it('enforces cross-date rules: endDate >= startDate and nextExecutionDate within [startDate, endDate]', () => {
    const endBeforeStart = recurringFormSchema.safeParse({
      type: 'EXPENSE',
      accountId: 1,
      categoryId: 2,
      amount: '100',
      frequency: 'MONTHLY',
      startDate: '2026-12-10',
      endDate: '2026-12-05',
      isActive: true,
    });
    assert.equal(endBeforeStart.success, false);
    if (!endBeforeStart.success) {
      assert.ok(endBeforeStart.error.issues.some((i) => i.path.join('.') === 'endDate'));
    }

    const nextBeforeStart = recurringFormSchema.safeParse({
      type: 'EXPENSE',
      accountId: 1,
      categoryId: 2,
      amount: '100',
      frequency: 'MONTHLY',
      startDate: '2026-12-10',
      nextExecutionDate: '2026-12-09',
      isActive: true,
    });
    assert.equal(nextBeforeStart.success, false);
    if (!nextBeforeStart.success) {
      assert.ok(
        nextBeforeStart.error.issues.some((i) => i.path.join('.') === 'nextExecutionDate'),
      );
    }

    const nextAfterEnd = recurringFormSchema.safeParse({
      type: 'EXPENSE',
      accountId: 1,
      categoryId: 2,
      amount: '100',
      frequency: 'MONTHLY',
      startDate: '2026-12-01',
      endDate: '2026-12-20',
      nextExecutionDate: '2026-12-25',
      isActive: true,
    });
    assert.equal(nextAfterEnd.success, false);
    if (!nextAfterEnd.success) {
      assert.ok(
        nextAfterEnd.error.issues.some((i) => i.path.join('.') === 'nextExecutionDate'),
      );
    }
  });

  it('builds full UpdateRecurringTransactionRequest when toggling active state', () => {
    const item: RecurringTransaction = {
      id: 14,
      userId: 1,
      accountId: 2,
      accountName: 'Main Bank',
      categoryId: 8,
      categoryName: 'Internet',
      categoryType: 'EXPENSE',
      amount: '350000.00',
      currencyCode: 'VND',
      merchant: 'FPT Telecom',
      location: 'HCMC',
      description: 'Fiber plan',
      frequency: 'MONTHLY',
      startDate: '2026-01-01',
      endDate: null,
      nextExecutionDate: '2027-01-01',
      lastExecutedDate: '2026-12-01',
      isActive: true,
      createdAt: '2026-01-01T00:00:00',
      updatedAt: '2026-12-01T00:00:00',
    };

    assert.deepEqual(toToggleRecurringActiveRequest(item), {
      accountId: 2,
      categoryId: 8,
      amount: '350000',
      currencyCode: 'VND',
      merchant: 'FPT Telecom',
      location: 'HCMC',
      description: 'Fiber plan',
      frequency: 'MONTHLY',
      startDate: '2026-01-01',
      endDate: null,
      nextExecutionDate: '2027-01-01',
      isActive: false,
    });

    const pausedItem: RecurringTransaction = {
      ...item,
      merchant: null,
      location: null,
      description: null,
      endDate: '2027-12-31',
      isActive: false,
    };

    assert.deepEqual(toToggleRecurringActiveRequest(pausedItem), {
      accountId: 2,
      categoryId: 8,
      amount: '350000',
      currencyCode: 'VND',
      frequency: 'MONTHLY',
      startDate: '2026-01-01',
      endDate: '2027-12-31',
      nextExecutionDate: '2027-01-01',
      isActive: true,
    });
  });

  it('converts a RecurringTransaction DTO into form defaults via recurringToFormValues', () => {
    const item: RecurringTransaction = {
      id: 14,
      userId: 1,
      accountId: 2,
      accountName: 'Main Bank',
      categoryId: 8,
      categoryName: 'Salary',
      categoryType: 'INCOME',
      amount: '25000000',
      currencyCode: 'VND',
      merchant: null,
      location: null,
      description: 'Monthly salary',
      frequency: 'MONTHLY',
      startDate: '2026-01-05',
      endDate: '2026-12-05',
      nextExecutionDate: '2026-12-05',
      lastExecutedDate: '2026-11-05',
      isActive: true,
      createdAt: '2026-01-05T00:00:00',
      updatedAt: '2026-11-05T00:00:00',
    };

    assert.deepEqual(recurringToFormValues(item), {
      type: 'INCOME',
      accountId: 2,
      categoryId: 8,
      amount: '25000000',
      currencyCode: 'VND',
      frequency: 'MONTHLY',
      startDate: '2026-01-05',
      endDate: '2026-12-05',
      nextExecutionDate: '2026-12-05',
      merchant: '',
      location: '',
      description: 'Monthly salary',
      isActive: true,
    });
  });

  it('accepts exact amount/date boundaries and rejects out-of-bounds text lengths or nextExecutionDate > endDate without startDate', () => {
    const minAndMax = [
      { amount: '0.01', expected: '0.01' },
      { amount: '1,234,567,890,123,456.99', expected: '1234567890123456.99' },
    ];
    for (const tc of minAndMax) {
      const parsed = recurringFormSchema.parse({
        type: 'EXPENSE',
        accountId: 1,
        categoryId: 2,
        amount: tc.amount,
        frequency: 'WEEKLY',
        startDate: '2026-12-01',
        endDate: '2026-12-01',
        nextExecutionDate: '2026-12-01',
        isActive: true,
      });
      assert.equal(toCreateRecurringRequest(parsed).amount, tc.expected);
    }

    const nextAfterEndWithoutStart = recurringFormSchema.safeParse({
      type: 'EXPENSE',
      accountId: 1,
      categoryId: 2,
      amount: '50',
      frequency: 'MONTHLY',
      startDate: '',
      endDate: '2026-12-20',
      nextExecutionDate: '2026-12-21',
      isActive: true,
    });
    assert.equal(nextAfterEndWithoutStart.success, false);
    if (!nextAfterEndWithoutStart.success) {
      assert.ok(
        nextAfterEndWithoutStart.error.issues.some((i) => i.path.join('.') === 'nextExecutionDate'),
      );
    }

    const textOverflow = recurringFormSchema.safeParse({
      type: 'EXPENSE',
      accountId: 1,
      categoryId: 2,
      amount: '50',
      frequency: 'MONTHLY',
      merchant: 'm'.repeat(256),
      location: 'l'.repeat(256),
      description: 'd'.repeat(1001),
      isActive: true,
    });
    assert.equal(textOverflow.success, false);
    if (!textOverflow.success) {
      const paths = textOverflow.error.issues.map((i) => i.path.join('.'));
      assert.ok(paths.includes('merchant'));
      assert.ok(paths.includes('location'));
      assert.ok(paths.includes('description'));
    }
  });

  it('slices ISO timestamps and handles null dates in recurringToFormValues and omits invalid fallback currency', () => {
    const parsed = recurringFormSchema.parse({
      type: 'EXPENSE',
      accountId: 1,
      categoryId: 2,
      amount: '100',
      currencyCode: '',
      frequency: 'WEEKLY',
      isActive: true,
    });
    assert.equal(toCreateRecurringRequest(parsed, 'INVALID').currencyCode, undefined);
    assert.deepEqual(toUpdateRecurringRequest(parsed), {
      accountId: 1,
      categoryId: 2,
      amount: '100',
      frequency: 'WEEKLY',
      endDate: null,
      isActive: true,
    });

    const item: RecurringTransaction = {
      id: 21,
      userId: 1,
      accountId: 2,
      accountName: 'Main',
      categoryId: 3,
      categoryName: 'Rent',
      categoryType: 'EXPENSE',
      amount: '1000.50',
      currencyCode: 'USD',
      merchant: null,
      location: null,
      description: null,
      frequency: 'MONTHLY',
      startDate: '2026-01-01T10:20:30Z',
      endDate: null,
      nextExecutionDate: null,
      lastExecutedDate: null,
      isActive: false,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    const form = recurringToFormValues(item);
    assert.equal(form.startDate, '2026-01-01');
    assert.equal(form.endDate, '');
    assert.equal(form.nextExecutionDate, '');
    assert.equal(form.amount, '1000.5');
  });
});
