import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  filterRecurringTransactions,
  recurringFormSchema,
  summarizeRecurringTransactions,
  toCreateRecurringPayload,
  toUpdateRecurringPayload,
} from './recurringUtils.ts';
import type { RecurringTransaction } from '../../../types/domain.ts';

function makeItem(overrides: Partial<RecurringTransaction> = {}): RecurringTransaction {
  return {
    id: 1,
    userId: 1,
    accountId: 1,
    accountName: 'Checking',
    categoryId: 2,
    categoryName: 'Rent',
    categoryType: 'EXPENSE',
    amount: '1500000.00',
    currencyCode: 'VND',
    merchant: 'Landlord',
    location: 'HCMC',
    description: 'Monthly rent',
    frequency: 'MONTHLY',
    startDate: '2026-01-01',
    endDate: null,
    nextExecutionDate: '2026-12-25',
    lastExecutedDate: '2026-11-25',
    isActive: true,
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-11-25T00:00:00',
    ...overrides,
  };
}

describe('recurringFormSchema & payload builders', () => {
  it('validates positive decimal amount and maps create/update payloads cleanly', () => {
    const parsed = recurringFormSchema.safeParse({
      accountId: '1',
      categoryId: '2',
      amount: '125000.50',
      currencyCode: 'vnd',
      merchant: '  Netflix  ',
      location: '',
      description: '  Subscription  ',
      frequency: 'MONTHLY',
      startDate: '2026-12-01',
      endDate: '2027-12-01',
      nextExecutionDate: '2026-12-25',
      isActive: true,
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      const createPayload = toCreateRecurringPayload(parsed.data);
      assert.equal(createPayload.accountId, 1);
      assert.equal(createPayload.categoryId, 2);
      assert.equal(createPayload.amount, '125000.50');
      assert.equal(createPayload.currencyCode, 'VND');
      assert.equal(createPayload.merchant, 'Netflix');
      assert.equal(createPayload.location, undefined);
      assert.equal(createPayload.description, 'Subscription');

      const updatePayload = toUpdateRecurringPayload(parsed.data);
      assert.equal(updatePayload.nextExecutionDate, '2026-12-25');
      assert.equal(updatePayload.isActive, true);
    }
  });

  it('rejects non-positive amount, >2 decimal places, and endDate before startDate', () => {
    assert.equal(
      recurringFormSchema.safeParse({
        accountId: '1',
        categoryId: '2',
        amount: '0',
        frequency: 'MONTHLY',
        startDate: '2026-12-01',
        isActive: true,
      }).success,
      false,
    );

    assert.equal(
      recurringFormSchema.safeParse({
        accountId: '1',
        categoryId: '2',
        amount: '10.123',
        frequency: 'MONTHLY',
        startDate: '2026-12-01',
        isActive: true,
      }).success,
      false,
    );

    const badRange = recurringFormSchema.safeParse({
      accountId: '1',
      categoryId: '2',
      amount: '100',
      frequency: 'MONTHLY',
      startDate: '2026-12-10',
      endDate: '2026-12-01',
      isActive: true,
    });
    assert.equal(badRange.success, false);
    if (!badRange.success) {
      assert.ok(badRange.error.issues.some((i) => i.path.join('.') === 'endDate'));
    }
  });
});

describe('filterRecurringTransactions & summarizeRecurringTransactions', () => {
  it('filters by status and search text and summarizes active/paused counts', () => {
    const items = [
      makeItem({ id: 1, merchant: 'Netflix', isActive: true, nextExecutionDate: '2026-12-28' }),
      makeItem({ id: 2, merchant: 'Gym', categoryName: 'Fitness', isActive: false, nextExecutionDate: '2026-12-24' }),
      makeItem({ id: 3, merchant: 'Spotify', isActive: true, nextExecutionDate: '2026-12-25' }),
    ];

    assert.equal(filterRecurringTransactions(items, '', 'ACTIVE').length, 2);
    assert.equal(filterRecurringTransactions(items, '', 'PAUSED').length, 1);
    assert.equal(filterRecurringTransactions(items, 'fit', 'ALL').length, 1);

    const summary = summarizeRecurringTransactions(items);
    assert.equal(summary.total, 3);
    assert.equal(summary.active, 2);
    assert.equal(summary.paused, 1);
    assert.equal(summary.nextDueDate, '2026-12-25');
  });
});
