import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { BalanceHistoryPoint, CategoryBreakdownItem } from '../../../types/domain.ts';
import {
  buildBalanceChartBars,
  buildSpendingMixSegments,
  computeBalanceHistoryInterval,
  computeNetWorth,
  computePeriodDateRange,
  formatDeltaPercentage,
  formatPeriodRangeLabel,
  formatSavingsRate,
  formatShortChartDate,
  getChartColor,
} from './dashboardFormatters.ts';

const SAMPLE_PALETTE = ['#1D4ED8', '#047857', '#B45309', '#6D28D9', '#0F766E'] as const;

describe('dashboardFormatters', () => {
  describe('computeNetWorth', () => {
    it('sums only active accounts using decimal.js precision including negative balances', () => {
      const result = computeNetWorth([
        { currentBalance: '1000.10', isActive: true },
        { currentBalance: '2000.20', isActive: true },
        { currentBalance: '-250.05', isActive: true },
        { currentBalance: '99999.99', isActive: false },
      ]);

      assert.equal(result.toFixed(2), '2750.25');
    });

    it('returns 0 when no active accounts exist', () => {
      const result = computeNetWorth([{ currentBalance: '500', isActive: false }]);
      assert.equal(result.toNumber(), 0);
    });
  });

  describe('computePeriodDateRange', () => {
    it('computes DAILY range for a reference date', () => {
      const ref = new Date(2026, 11, 16); // Dec 16, 2026 (Wed)
      assert.deepEqual(computePeriodDateRange('DAILY', ref), {
        startDate: '2026-12-16',
        endDate: '2026-12-16',
      });
    });

    it('computes ISO Monday-to-Sunday WEEKLY range including Sunday edge case', () => {
      const wednesday = new Date(2026, 11, 16); // Dec 16, 2026 (Wed)
      assert.deepEqual(computePeriodDateRange('WEEKLY', wednesday), {
        startDate: '2026-12-14',
        endDate: '2026-12-20',
      });

      const sunday = new Date(2026, 11, 20); // Dec 20, 2026 (Sun)
      assert.deepEqual(computePeriodDateRange('WEEKLY', sunday), {
        startDate: '2026-12-14',
        endDate: '2026-12-20',
      });
    });

    it('computes MONTHLY range including February leap year', () => {
      const febLeap = new Date(2024, 1, 10);
      assert.deepEqual(computePeriodDateRange('MONTHLY', febLeap), {
        startDate: '2024-02-01',
        endDate: '2024-02-29',
      });

      const dec = new Date(2026, 11, 16);
      assert.deepEqual(computePeriodDateRange('MONTHLY', dec), {
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      });
    });

    it('computes YEARLY range', () => {
      const ref = new Date(2026, 5, 1);
      assert.deepEqual(computePeriodDateRange('YEARLY', ref), {
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
    });
  });

  describe('computeBalanceHistoryInterval', () => {
    it('maps dashboard periods to legible chart intervals', () => {
      assert.equal(computeBalanceHistoryInterval('DAILY'), 'DAILY');
      assert.equal(computeBalanceHistoryInterval('WEEKLY'), 'DAILY');
      assert.equal(computeBalanceHistoryInterval('MONTHLY'), 'DAILY');
      assert.equal(computeBalanceHistoryInterval('YEARLY'), 'MONTHLY');
    });
  });

  describe('formatPeriodRangeLabel', () => {
    it('formats same-day, same-year, cross-year, and invalid ranges', () => {
      assert.equal(formatPeriodRangeLabel('2026-12-16', '2026-12-16'), 'Dec 16, 2026');
      assert.equal(formatPeriodRangeLabel('2026-12-01', '2026-12-31'), 'Dec 1 – Dec 31, 2026');
      assert.equal(
        formatPeriodRangeLabel('2026-12-28', '2027-01-03'),
        'Dec 28, 2026 – Jan 3, 2027',
      );
      assert.equal(formatPeriodRangeLabel('invalid', 'dates'), 'invalid – dates');
    });
  });

  describe('formatDeltaPercentage & formatSavingsRate', () => {
    it('formats signed percentage deltas with 1 decimal place', () => {
      assert.equal(formatDeltaPercentage('12.35'), '+12.4%');
      assert.equal(formatDeltaPercentage('-4.24'), '-4.2%');
      assert.equal(formatDeltaPercentage('0'), '0.0%');
      assert.equal(formatDeltaPercentage('-0.01'), '0.0%');
    });

    it('formats savings rate with 1 decimal place', () => {
      assert.equal(formatSavingsRate('24.56'), '24.6%');
      assert.equal(formatSavingsRate('-5.12'), '-5.1%');
      assert.equal(formatSavingsRate(0), '0.0%');
    });
  });

  describe('getChartColor & buildSpendingMixSegments', () => {
    it('preserves valid hex colors and falls back to palette for invalid values', () => {
      assert.equal(getChartColor(0, '#FF5733', SAMPLE_PALETTE), '#FF5733');
      assert.equal(getChartColor(1, ' #abc ', SAMPLE_PALETTE), '#abc');
      assert.equal(getChartColor(1, 'not-a-hex', SAMPLE_PALETTE), '#047857');
      assert.equal(getChartColor(5, null, SAMPLE_PALETTE), '#1D4ED8');
    });

    it('allocates spending mix percentages summing to 100 using largest remainder', () => {
      const categories: CategoryBreakdownItem[] = [
        {
          categoryId: 1,
          categoryName: 'Food',
          icon: 'restaurant',
          color: '#EF4444',
          amount: '100',
          percentage: '33.33',
          transactionCount: 4,
        },
        {
          categoryId: 2,
          categoryName: 'Rent',
          icon: 'home',
          color: null,
          amount: '100',
          percentage: '33.33',
          transactionCount: 1,
        },
        {
          categoryId: 3,
          categoryName: 'Transport',
          icon: 'car',
          color: 'bad',
          amount: '100',
          percentage: '33.33',
          transactionCount: 3,
        },
      ];

      const segments = buildSpendingMixSegments(categories, SAMPLE_PALETTE);
      assert.equal(segments.length, 3);
      assert.equal(
        segments.reduce((sum, s) => sum + s.sharePercent, 0),
        100,
      );
      assert.equal(segments[0].color, '#EF4444');
      assert.equal(segments[1].color, '#047857');
      assert.equal(segments[2].color, '#B45309');
    });

    it('returns empty array for empty categories', () => {
      assert.deepEqual(buildSpendingMixSegments([], SAMPLE_PALETTE), []);
    });
  });

  describe('buildBalanceChartBars & formatShortChartDate', () => {
    it('normalizes varying positive and negative balance points between 0.12 and 1.0', () => {
      const points: BalanceHistoryPoint[] = [
        {
          date: '2026-12-01',
          periodStart: '2026-12-01',
          periodEnd: '2026-12-01',
          balance: '-100',
          income: '0',
          expense: '100',
          netChange: '-100',
        },
        {
          date: '2026-12-02',
          periodStart: '2026-12-02',
          periodEnd: '2026-12-02',
          balance: '100',
          income: '200',
          expense: '0',
          netChange: '200',
        },
        {
          date: '2026-12-03',
          periodStart: '2026-12-03',
          periodEnd: '2026-12-03',
          balance: '300',
          income: '200',
          expense: '0',
          netChange: '200',
        },
      ];

      const result = buildBalanceChartBars(points);
      assert.equal(result.minBalance.toNumber(), -100);
      assert.equal(result.maxBalance.toNumber(), 300);
      assert.equal(result.bars.length, 3);
      assert.equal(result.bars[0].heightRatio, 0.12);
      assert.equal(result.bars[0].isNegative, true);
      assert.equal(result.bars[1].heightRatio, 0.56);
      assert.equal(result.bars[2].heightRatio, 1);
      assert.equal(result.bars[2].isNegative, false);
    });

    it('handles flat balance series and empty series gracefully', () => {
      const flatPoint: BalanceHistoryPoint = {
        date: '2026-12-01',
        periodStart: '2026-12-01',
        periodEnd: '2026-12-01',
        balance: '500',
        income: '0',
        expense: '0',
        netChange: '0',
      };

      const flat = buildBalanceChartBars([flatPoint, { ...flatPoint, date: '2026-12-02' }]);
      assert.equal(flat.bars[0].heightRatio, 0.6);
      assert.equal(flat.bars[1].heightRatio, 0.6);

      const empty = buildBalanceChartBars([]);
      assert.deepEqual(empty.bars, []);
      assert.equal(empty.minBalance.toNumber(), 0);
      assert.equal(empty.maxBalance.toNumber(), 0);
    });

    it('formats short chart dates and falls back for invalid strings', () => {
      assert.equal(formatShortChartDate('2026-12-16'), 'Dec 16');
      assert.equal(formatShortChartDate('not-a-date'), 'not-a-date');
    });
  });
});
