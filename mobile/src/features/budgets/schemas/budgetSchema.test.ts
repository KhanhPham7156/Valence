import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Decimal } from 'decimal.js';

import type { Budget, Category } from '../../../types/domain';
import {
  budgetFormSchema,
  budgetToFormValues,
  filterBudgetsByPeriod,
  flattenExpenseCategories,
  formatDaysRemaining,
  getBudgetThresholdState,
  summarizeBudgets,
  toCreateBudgetRequest,
  toUpdateBudgetRequest,
} from './budgetSchema.ts';

function makeBudget(overrides: Partial<Budget> = {}): Budget {
  return {
    id: 1,
    userId: 1,
    categoryId: 10,
    categoryName: 'Groceries',
    name: 'Monthly Groceries',
    limitAmount: '500.00',
    spentAmount: '250.00',
    remainingAmount: '250.00',
    spentPercentage: '50',
    currencyCode: 'USD',
    period: 'MONTHLY',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    currentPeriodStart: '2026-12-01',
    currentPeriodEnd: '2026-12-31',
    daysRemaining: 13,
    isActive: true,
    createdAt: '2026-12-01T00:00:00',
    updatedAt: '2026-12-01T00:00:00',
    ...overrides,
  };
}

describe('budgetSchema & helpers', () => {
  it('validates and maps CreateBudgetRequest with Decimal limitAmount and uppercased currency', () => {
    const parsed = budgetFormSchema.parse({
      name: '  Monthly Groceries  ',
      limitAmount: ' 1,500.50 ',
      period: 'MONTHLY',
      categoryId: 10,
      currencyCode: ' usd ',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isActive: true,
    });

    assert.deepEqual(toCreateBudgetRequest(parsed), {
      categoryId: 10,
      name: 'Monthly Groceries',
      limitAmount: '1500.5',
      currencyCode: 'USD',
      period: 'MONTHLY',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isActive: true,
    });
  });

  it('supports null categoryId (All Expenses) and optional empty dates/currency', () => {
    const parsed = budgetFormSchema.parse({
      name: 'Overall Weekly Cap',
      limitAmount: '200',
      period: 'WEEKLY',
      categoryId: null,
      currencyCode: '',
      startDate: '',
      endDate: '',
      isActive: false,
    });

    assert.deepEqual(toCreateBudgetRequest(parsed), {
      categoryId: null,
      name: 'Overall Weekly Cap',
      limitAmount: '200',
      period: 'WEEKLY',
      isActive: false,
    });

    assert.deepEqual(toUpdateBudgetRequest(parsed), {
      categoryId: null,
      name: 'Overall Weekly Cap',
      limitAmount: '200',
      period: 'WEEKLY',
      endDate: null,
      isActive: false,
    });
  });

  it('rejects blank name, invalid limitAmount digits/min, bad currency, invalid date, and endDate before startDate', () => {
    const tooSmall = budgetFormSchema.safeParse({
      name: '   ',
      limitAmount: '0.00',
      period: 'MONTHLY',
      categoryId: null,
      currencyCode: 'US',
      startDate: '2026-02-30',
      endDate: '2026-12-01',
      isActive: true,
    });

    assert.equal(tooSmall.success, false);
    if (!tooSmall.success) {
      const paths = tooSmall.error.issues.map((i) => i.path.join('.'));
      assert.ok(paths.includes('name'));
      assert.ok(paths.includes('limitAmount'));
      assert.ok(paths.includes('currencyCode'));
      assert.ok(paths.includes('startDate'));
    }

    const tooManyDecimals = budgetFormSchema.safeParse({
      name: 'Test',
      limitAmount: '10.123',
      period: 'DAILY',
      categoryId: null,
      currencyCode: 'VND',
      startDate: '2026-12-10',
      endDate: '2026-12-01',
      isActive: true,
    });

    assert.equal(tooManyDecimals.success, false);
    if (!tooManyDecimals.success) {
      const paths = tooManyDecimals.error.issues.map((i) => i.path.join('.'));
      assert.ok(paths.includes('limitAmount'));
      assert.ok(paths.includes('endDate'));
    }

    const tooManyIntegers = budgetFormSchema.safeParse({
      name: 'Test',
      limitAmount: '12345678901234567',
      period: 'YEARLY',
      categoryId: null,
      currencyCode: '',
      startDate: '',
      endDate: '',
      isActive: true,
    });

    assert.equal(tooManyIntegers.success, false);
    if (!tooManyIntegers.success) {
      const paths = tooManyIntegers.error.issues.map((i) => i.path.join('.'));
      assert.ok(paths.includes('limitAmount'));
    }
  });

  it('converts Budget DTO to edit form defaults', () => {
    const budget = makeBudget({
      categoryId: null,
      categoryName: null,
      limitAmount: '1250000.00',
      startDate: '2026-12-01T00:00:00',
      endDate: null,
      isActive: true,
    });

    assert.deepEqual(budgetToFormValues(budget), {
      name: 'Monthly Groceries',
      limitAmount: '1250000',
      period: 'MONTHLY',
      categoryId: null,
      currencyCode: 'USD',
      startDate: '2026-12-01',
      endDate: '',
      isActive: true,
    });
  });

  it('computes budget threshold state with Decimal precision (SAFE, WARNING >= 80%, EXCEEDED > 100%)', () => {
    const safe = getBudgetThresholdState('79.99', '100');
    assert.equal(safe.status, 'SAFE');
    assert.equal(safe.isOver, false);
    assert.equal(safe.remaining.toFixed(2), '20.01');
    assert.equal(safe.overAmount.toFixed(2), '0.00');
    assert.equal(safe.percentage, 80);
    assert.equal(safe.cappedPercentage, 80);

    const exactWarning = getBudgetThresholdState('80.00', '100');
    assert.equal(exactWarning.status, 'WARNING');
    assert.equal(exactWarning.isOver, false);
    assert.equal(exactWarning.remaining.toFixed(2), '20.00');
    assert.equal(exactWarning.overAmount.toFixed(2), '0.00');
    assert.equal(exactWarning.cappedPercentage, 80);

    const atLimit = getBudgetThresholdState('100.00', '100');
    assert.equal(atLimit.status, 'WARNING');
    assert.equal(atLimit.isOver, false);
    assert.equal(atLimit.remaining.toFixed(2), '0.00');
    assert.equal(atLimit.overAmount.toFixed(2), '0.00');
    assert.equal(atLimit.cappedPercentage, 100);

    const exceeded = getBudgetThresholdState('100.10', '100.05');
    assert.equal(exceeded.status, 'EXCEEDED');
    assert.equal(exceeded.isOver, true);
    assert.equal(exceeded.overAmount.toFixed(2), '0.05');
    assert.equal(exceeded.remaining.toFixed(2), '-0.05');
    assert.equal(exceeded.cappedPercentage, 100);
  });

  it('formats days remaining labels', () => {
    assert.equal(formatDaysRemaining(0), 'Ends today');
    assert.equal(formatDaysRemaining(-3), 'Ends today');
    assert.equal(formatDaysRemaining(1), '1 day left');
    assert.equal(formatDaysRemaining(14), '14 days left');
  });

  it('filters budgets by period and summarizes totals per currency with Decimal', () => {
    const budgets: Budget[] = [
      makeBudget({
        id: 1,
        period: 'MONTHLY',
        currencyCode: 'USD',
        limitAmount: '100.10',
        spentAmount: '85.00',
      }),
      makeBudget({
        id: 2,
        period: 'WEEKLY',
        currencyCode: 'USD',
        limitAmount: '50.20',
        spentAmount: '60.00',
      }),
      makeBudget({
        id: 3,
        period: 'MONTHLY',
        currencyCode: 'VND',
        limitAmount: '2000000',
        spentAmount: '500000',
      }),
    ];

    assert.deepEqual(
      filterBudgetsByPeriod(budgets, 'ALL').map((b) => b.id),
      [1, 2, 3],
    );
    assert.deepEqual(
      filterBudgetsByPeriod(budgets, 'MONTHLY').map((b) => b.id),
      [1, 3],
    );

    const summary = summarizeBudgets(budgets);
    assert.equal(summary.budgetCount, 3);
    assert.equal(summary.warningCount, 1);
    assert.equal(summary.exceededCount, 1);
    assert.equal(summary.byCurrency.length, 2);
    assert.equal(summary.byCurrency[0].currencyCode, 'USD');
    assert.equal(summary.byCurrency[0].totalLimit.toFixed(2), '150.30');
    assert.equal(summary.byCurrency[0].totalSpent.toFixed(2), '145.00');
    assert.equal(summary.byCurrency[0].totalRemaining.toFixed(2), '5.30');
  });

  it('flattens EXPENSE category tree into Parent > Child options and ignores INCOME', () => {
    const categories: Category[] = [
      {
        id: 1,
        userId: null,
        name: 'Food',
        type: 'EXPENSE',
        icon: null,
        color: null,
        isDefault: true,
        parentId: null,
        subcategories: [
          {
            id: 2,
            userId: null,
            name: 'Groceries',
            type: 'EXPENSE',
            icon: null,
            color: null,
            isDefault: true,
            parentId: 1,
            subcategories: [],
            createdAt: '',
            updatedAt: '',
          },
        ],
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 3,
        userId: null,
        name: 'Salary',
        type: 'INCOME',
        icon: null,
        color: null,
        isDefault: true,
        parentId: null,
        subcategories: [],
        createdAt: '',
        updatedAt: '',
      },
    ];

    assert.deepEqual(flattenExpenseCategories(categories), [
      { id: 1, name: 'Food', label: 'Food', parentId: null },
      { id: 2, name: 'Groceries', label: 'Food > Groceries', parentId: 1 },
    ]);
  });

  it('enforces exact limitAmount boundaries (0.01 min, 16 integer digits max, multi-comma stripping), name max 100, and same-day date ranges', () => {
    const minValid = budgetFormSchema.parse({
      name: 'a'.repeat(100),
      limitAmount: '0.01',
      period: 'DAILY',
      categoryId: null,
      currencyCode: 'vnd',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      isActive: true,
    });
    assert.equal(toCreateBudgetRequest(minValid).limitAmount, '0.01');

    const max16Digits = budgetFormSchema.parse({
      name: 'Max 16 Integer Digits',
      limitAmount: '9,999,999,999,999,999.99',
      period: 'YEARLY',
      categoryId: null,
      isActive: true,
    });
    assert.equal(toCreateBudgetRequest(max16Digits).limitAmount, '9999999999999999.99');

    const nameTooLong = budgetFormSchema.safeParse({
      name: 'a'.repeat(101),
      limitAmount: '100',
      period: 'MONTHLY',
      categoryId: null,
      isActive: true,
    });
    assert.equal(nameTooLong.success, false);
  });

  it('handles zero/Decimal limits in getBudgetThresholdState, empty summary, and deduplicates nested categories', () => {
    const zeroLimitZeroSpent = getBudgetThresholdState(new Decimal('0'), new Decimal('0'));
    assert.equal(zeroLimitZeroSpent.status, 'SAFE');
    assert.equal(zeroLimitZeroSpent.percentage, 0);
    assert.equal(zeroLimitZeroSpent.cappedPercentage, 0);

    const zeroLimitPositiveSpent = getBudgetThresholdState('10', '0');
    assert.equal(zeroLimitPositiveSpent.status, 'EXCEEDED');
    assert.equal(zeroLimitPositiveSpent.isOver, true);
    assert.equal(zeroLimitPositiveSpent.overAmount.toFixed(), '10');

    const emptySummary = summarizeBudgets([]);
    assert.deepEqual(emptySummary, {
      byCurrency: [],
      budgetCount: 0,
      warningCount: 0,
      exceededCount: 0,
    });

    const nestedWithDuplicate: Category[] = [
      {
        id: 10,
        userId: null,
        name: 'Living',
        type: 'EXPENSE',
        icon: null,
        color: null,
        isDefault: true,
        parentId: null,
        subcategories: [
          {
            id: 11,
            userId: null,
            name: 'Utilities',
            type: 'EXPENSE',
            icon: null,
            color: null,
            isDefault: true,
            parentId: 10,
            subcategories: [
              {
                id: 12,
                userId: null,
                name: 'Electric',
                type: 'EXPENSE',
                icon: null,
                color: null,
                isDefault: true,
                parentId: 11,
                subcategories: [],
                createdAt: '',
                updatedAt: '',
              },
            ],
            createdAt: '',
            updatedAt: '',
          },
        ],
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 10,
        userId: null,
        name: 'Living',
        type: 'EXPENSE',
        icon: null,
        color: null,
        isDefault: true,
        parentId: null,
        subcategories: [],
        createdAt: '',
        updatedAt: '',
      },
    ];
    assert.deepEqual(
      flattenExpenseCategories(nestedWithDuplicate).map((c) => c.label),
      ['Living', 'Living > Utilities', 'Living > Utilities > Electric'],
    );
  });
});
