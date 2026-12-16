import { Decimal } from 'decimal.js';

import type { MoneyAmount } from '../../../types/api';
import type {
  Account,
  AnalyticsPeriod,
  BalanceHistoryPoint,
  CategoryBreakdownItem,
} from '../../../types/domain';

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const MIN_BAR_HEIGHT_RATIO = 0.12;
const FLAT_BAR_HEIGHT_RATIO = 0.6;

type DecimalInput = MoneyAmount | Decimal;

function toDecimalValue(value: DecimalInput): Decimal {
  return value instanceof Decimal ? value : new Decimal(value);
}

/**
 * Sum current balances of all active accounts using Decimal precision.
 */
export function computeNetWorth(
  accounts: readonly Pick<Account, 'currentBalance' | 'isActive'>[],
): Decimal {
  return accounts.reduce<Decimal>((acc, account) => {
    if (!account.isActive) {
      return acc;
    }
    return acc.plus(toDecimalValue(account.currentBalance));
  }, new Decimal(0));
}

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Compute inclusive start/end ISO date strings (YYYY-MM-DD) for an analytics period.
 */
export function computePeriodDateRange(
  period: AnalyticsPeriod,
  referenceDate: Date = new Date(),
): { startDate: string; endDate: string } {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const day = referenceDate.getDate();

  if (period === 'DAILY') {
    const iso = formatLocalIsoDate(new Date(year, month, day));
    return { startDate: iso, endDate: iso };
  }

  if (period === 'WEEKLY') {
    // ISO 8601 Monday-based week
    const dayOfWeek = referenceDate.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const start = new Date(year, month, day + diffToMonday);
    const end = new Date(year, month, day + diffToMonday + 6);
    return {
      startDate: formatLocalIsoDate(start),
      endDate: formatLocalIsoDate(end),
    };
  }

  if (period === 'YEARLY') {
    return {
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
    };
  }

  // MONTHLY
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  return {
    startDate: formatLocalIsoDate(start),
    endDate: formatLocalIsoDate(end),
  };
}

/**
 * Map a dashboard analytics period to an appropriate balance-history bucket interval.
 */
export function computeBalanceHistoryInterval(
  period: AnalyticsPeriod,
): AnalyticsPeriod {
  if (period === 'YEARLY') {
    return 'MONTHLY';
  }
  return 'DAILY';
}

/**
 * Format an inclusive ISO date range for compact dashboard display.
 */
export function formatPeriodRangeLabel(startDate: string, endDate: string): string {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startDate} – ${endDate}`;
  }

  const fullFormatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (startDate === endDate) {
    return fullFormatter.format(start);
  }

  if (start.getFullYear() === end.getFullYear()) {
    const shortFormatter = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return `${shortFormatter.format(start)} – ${fullFormatter.format(end)}`;
  }

  return `${fullFormatter.format(start)} – ${fullFormatter.format(end)}`;
}

/**
 * Format a percentage delta with explicit `+` / `-` sign and 1 decimal place.
 */
export function formatDeltaPercentage(value: DecimalInput): string {
  const decimal = toDecimalValue(value).toDecimalPlaces(1, Decimal.ROUND_HALF_UP);
  if (decimal.isZero()) {
    return '0.0%';
  }
  const sign = decimal.isPositive() ? '+' : '-';
  return `${sign}${decimal.abs().toFixed(1)}%`;
}

/**
 * Format savings rate with 1 decimal place.
 */
export function formatSavingsRate(value: DecimalInput): string {
  const decimal = toDecimalValue(value).toDecimalPlaces(1, Decimal.ROUND_HALF_UP);
  if (decimal.isZero()) {
    return '0.0%';
  }
  return `${decimal.toFixed(1)}%`;
}

/**
 * Resolve a valid hex color or cycle through the provided chart palette.
 */
export function getChartColor(
  index: number,
  customColor: string | null | undefined,
  palette: readonly string[],
): string {
  if (customColor && HEX_COLOR_RE.test(customColor.trim())) {
    return customColor.trim();
  }
  return palette[index % palette.length];
}

function allocateLargestRemainder(values: readonly DecimalInput[]): number[] {
  if (values.length === 0) {
    return [];
  }

  const decimals = values.map((value) => {
    const parsed = toDecimalValue(value);
    return parsed.isNegative() ? new Decimal(0) : parsed;
  });

  const total = decimals.reduce(
    (acc, current) => acc.plus(current),
    new Decimal(0),
  );

  if (total.lte(0)) {
    return decimals.map(() => 0);
  }

  const targetUnits = new Decimal(100);
  const shares = decimals.map((value, index) => {
    const exactUnits = value.div(total).times(targetUnits);
    const floored = exactUnits.floor();
    const remainder = exactUnits.minus(floored);
    return { index, floored, remainder };
  });

  const allocatedUnits = shares.reduce(
    (acc, item) => acc.plus(item.floored),
    new Decimal(0),
  );
  const remainingUnits = targetUnits.minus(allocatedUnits).toNumber();

  const sortedByRemainder = [...shares].sort((a, b) => {
    const cmp = b.remainder.comparedTo(a.remainder);
    return cmp !== 0 ? cmp : a.index - b.index;
  });

  const resultUnits = shares.map((item) => item.floored);
  for (let i = 0; i < remainingUnits; i += 1) {
    const target = sortedByRemainder[i];
    if (target) {
      resultUnits[target.index] = resultUnits[target.index].plus(1);
    }
  }

  return resultUnits.map((units) => units.toNumber());
}

export interface SpendingMixSegment {
  item: CategoryBreakdownItem;
  sharePercent: number;
  color: string;
}

/**
 * Build 100%-normalized spending mix segments using largest-remainder allocation.
 */
export function buildSpendingMixSegments(
  categories: readonly CategoryBreakdownItem[],
  palette: readonly string[],
): SpendingMixSegment[] {
  if (categories.length === 0) {
    return [];
  }

  const percentages = allocateLargestRemainder(
    categories.map((category) => category.amount),
  );

  return categories.map((item, index) => ({
    item,
    sharePercent: percentages[index] ?? 0,
    color: getChartColor(index, item.color, palette),
  }));
}

export interface BalanceChartBar {
  point: BalanceHistoryPoint;
  heightRatio: number;
  isNegative: boolean;
  label: string;
}

export interface BalanceChartSeries {
  bars: BalanceChartBar[];
  minBalance: Decimal;
  maxBalance: Decimal;
}

/**
 * Format an ISO date string as a compact chart label (e.g., "Dec 16").
 */
export function formatShortChartDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

/**
 * Normalize balance history points into [0.12 .. 1.0] vertical bar height ratios using Decimal.
 */
export function buildBalanceChartBars(
  points: readonly BalanceHistoryPoint[],
): BalanceChartSeries {
  if (points.length === 0) {
    return {
      bars: [],
      minBalance: new Decimal(0),
      maxBalance: new Decimal(0),
    };
  }

  const balances = points.map((point) => toDecimalValue(point.balance));
  let minBalance = balances[0];
  let maxBalance = balances[0];

  for (const balance of balances) {
    if (balance.lt(minBalance)) {
      minBalance = balance;
    }
    if (balance.gt(maxBalance)) {
      maxBalance = balance;
    }
  }

  const span = maxBalance.minus(minBalance);
  const scaleSpan = new Decimal(1 - MIN_BAR_HEIGHT_RATIO);

  const bars: BalanceChartBar[] = points.map((point, index) => {
    const value = balances[index];
    const heightRatio = span.isZero()
      ? FLAT_BAR_HEIGHT_RATIO
      : value
          .minus(minBalance)
          .div(span)
          .times(scaleSpan)
          .plus(MIN_BAR_HEIGHT_RATIO)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
          .toNumber();

    return {
      point,
      heightRatio,
      isNegative: value.isNegative(),
      label: formatShortChartDate(point.date),
    };
  });

  return {
    bars,
    minBalance,
    maxBalance,
  };
}
