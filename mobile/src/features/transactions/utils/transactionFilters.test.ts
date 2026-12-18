import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Transaction } from '../../../types/domain';
import {
  buildTransactionQueryParams,
  countActiveFilters,
  DEFAULT_TRANSACTION_FILTERS,
  formatTransactionDateHeader,
  getPresetDateRange,
  groupTransactionsByDate,
  mergeTransactionRouteParams,
  parseTransactionRouteParams,
  shiftIsoDate,
  validateFilterDraft,
} from './transactionFilters.ts';

function makeTx(id: number, transactionDate: string): Transaction {
  return {
    id,
    userId: 1,
    accountId: 1,
    accountName: 'Bank',
    categoryId: 2,
    categoryName: 'Food',
    categoryType: 'EXPENSE',
    receiptId: null,
    amount: '100',
    currencyCode: 'USD',
    merchant: `Merchant ${id}`,
    location: null,
    description: null,
    transactionDate,
    createdAt: `${transactionDate}T10:00:00`,
    updatedAt: `${transactionDate}T10:00:00`,
  };
}

describe('transactionFilters', () => {
  it('counts active filters excluding default sort', () => {
    assert.equal(countActiveFilters(DEFAULT_TRANSACTION_FILTERS), 0);

    assert.equal(
      countActiveFilters({
        ...DEFAULT_TRANSACTION_FILTERS,
        type: 'EXPENSE',
        accountId: 2,
        categoryId: 5,
        startDate: '2026-12-01',
        endDate: '2026-12-18',
        minAmount: '50',
        sortBy: 'amount',
        sortDir: 'asc',
      }),
      6,
    );
  });

  it('builds sanitized TransactionQueryParams from filters, search, and pagination', () => {
    const params = buildTransactionQueryParams(
      {
        type: 'INCOME',
        accountId: 4,
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        minAmount: '1,000.50',
        maxAmount: '5,000',
        sortBy: 'amount',
        sortDir: 'asc',
      },
      '  salary  ',
      2,
      20,
    );

    assert.deepEqual(params, {
      type: 'INCOME',
      accountId: 4,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      minAmount: '1000.5',
      maxAmount: '5000',
      search: 'salary',
      page: 2,
      size: 20,
      sortBy: 'amount',
      sortDir: 'asc',
    });
  });

  it('validates date ranges and decimal amount ranges in filter draft', () => {
    assert.equal(
      validateFilterDraft({
        ...DEFAULT_TRANSACTION_FILTERS,
        startDate: '2026-12-01',
        endDate: '2026-12-18',
        minAmount: '10',
        maxAmount: '200.50',
      }),
      null,
    );

    assert.ok(
      validateFilterDraft({
        ...DEFAULT_TRANSACTION_FILTERS,
        startDate: '2026-12-20',
        endDate: '2026-12-10',
      })?.includes('Start date'),
    );

    assert.ok(
      validateFilterDraft({
        ...DEFAULT_TRANSACTION_FILTERS,
        minAmount: '500',
        maxAmount: '100',
      })?.includes('Minimum amount'),
    );

    assert.ok(
      validateFilterDraft({
        ...DEFAULT_TRANSACTION_FILTERS,
        startDate: '2026-02-30',
      })?.includes('YYYY-MM-DD'),
    );
  });

  it('groups transactions by date preserving order', () => {
    const grouped = groupTransactionsByDate([
      makeTx(1, '2026-12-18'),
      makeTx(2, '2026-12-18'),
      makeTx(3, '2026-12-17'),
    ]);

    assert.equal(grouped.length, 2);
    assert.equal(grouped[0].date, '2026-12-18');
    assert.deepEqual(
      grouped[0].items.map((item) => item.id),
      [1, 2],
    );
    assert.equal(grouped[1].date, '2026-12-17');
    assert.deepEqual(
      grouped[1].items.map((item) => item.id),
      [3],
    );
  });

  it('formats Today, Yesterday, and calendar date headers cleanly', () => {
    assert.equal(formatTransactionDateHeader('2026-12-18', '2026-12-18'), 'Today');
    assert.equal(
      formatTransactionDateHeader('2026-12-17', '2026-12-18'),
      'Yesterday',
    );
    assert.ok(
      formatTransactionDateHeader('2026-12-10', '2026-12-18').includes('Dec'),
    );
  });

  it('shifts ISO dates and computes preset date ranges accurately', () => {
    assert.equal(shiftIsoDate('2026-12-18', -1), '2026-12-17');
    assert.equal(shiftIsoDate('2026-03-01', -1), '2026-02-28');
    assert.equal(shiftIsoDate('2024-03-01', -1), '2024-02-29');

    const ref = new Date(2026, 11, 18); // Dec 18, 2026
    assert.deepEqual(getPresetDateRange('THIS_MONTH', ref), {
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    assert.deepEqual(getPresetDateRange('LAST_30_DAYS', ref), {
      startDate: '2026-11-19',
      endDate: '2026-12-18',
    });
    assert.deepEqual(getPresetDateRange('THIS_YEAR', ref), {
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });
  });

  it('parses valid accountId, categoryId, and type route params and ignores invalid values', () => {
    assert.deepEqual(
      parseTransactionRouteParams({
        accountId: '5',
        categoryId: '12',
        type: 'expense',
      }),
      {
        accountId: 5,
        categoryId: 12,
        type: 'EXPENSE',
        hasAnyParam: true,
        key: '5|12|EXPENSE',
      },
    );

    assert.deepEqual(
      parseTransactionRouteParams({
        accountId: ['7', '9'],
        categoryId: '-3',
        type: 'INVALID',
      }),
      {
        accountId: 7,
        categoryId: undefined,
        type: undefined,
        hasAnyParam: true,
        key: '7||',
      },
    );

    assert.deepEqual(
      parseTransactionRouteParams({
        accountId: '0',
        categoryId: 'abc',
        type: '',
      }),
      {
        accountId: undefined,
        categoryId: undefined,
        type: undefined,
        hasAnyParam: false,
        key: '||',
      },
    );
  });

  it('replaces stale route filter dimensions cleanly when merging new route params', () => {
    const afterAccountNav = mergeTransactionRouteParams(
      DEFAULT_TRANSACTION_FILTERS,
      parseTransactionRouteParams({ accountId: '3' }),
    );
    assert.deepEqual(afterAccountNav, {
      ...DEFAULT_TRANSACTION_FILTERS,
      accountId: 3,
    });

    const afterCategoryBudgetNav = mergeTransactionRouteParams(
      afterAccountNav,
      parseTransactionRouteParams({ categoryId: '10', type: 'EXPENSE' }),
    );
    assert.deepEqual(afterCategoryBudgetNav, {
      ...DEFAULT_TRANSACTION_FILTERS,
      categoryId: 10,
      type: 'EXPENSE',
    });

    const afterOverallBudgetNav = mergeTransactionRouteParams(
      afterCategoryBudgetNav,
      parseTransactionRouteParams({ type: 'EXPENSE' }),
    );
    assert.deepEqual(afterOverallBudgetNav, {
      ...DEFAULT_TRANSACTION_FILTERS,
      type: 'EXPENSE',
    });

    assert.deepEqual(
      mergeTransactionRouteParams(
        afterOverallBudgetNav,
        parseTransactionRouteParams({}),
      ),
      afterOverallBudgetNav,
    );
  });
});
