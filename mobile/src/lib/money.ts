import { Decimal } from 'decimal.js';

export type MoneyInput = string | number | Decimal;

/**
 * Safely parse a monetary value from backend BigDecimal (string/number)
 * without floating-point precision loss.
 */
export function toDecimal(value: MoneyInput): Decimal {
  return new Decimal(value);
}

/**
 * Safely parse a raw user-entered monetary string into a Decimal.
 * Strips surrounding whitespace and comma thousands separators.
 * Returns null for empty, non-numeric, or non-finite inputs.
 */
export function parseMoneyInput(raw: string): Decimal | null {
  const normalized = raw.trim().replaceAll(',', '');
  if (!normalized) {
    return null;
  }

  try {
    const parsed = new Decimal(normalized);
    return parsed.isFinite() ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Format a monetary value for display using Intl.NumberFormat.
 */
export function formatCurrency(
  value: MoneyInput,
  currency = 'VND',
  locale = 'vi-VN',
): string {
  const amount = toDecimal(value);
  const numeric = amount.isZero() ? 0 : amount.toNumber();
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'VND' ? 0 : 2,
  }).format(numeric);
}

/** Alias matching Valence Web's formatMoney naming. */
export const formatMoney = formatCurrency;

export interface FormatSignedAmountOptions {
  showPlus?: boolean;
}

/**
 * Format a monetary value with an explicit `+` or `-` prefix for non-zero amounts.
 */
export function formatSignedAmount(
  value: MoneyInput,
  currency = 'VND',
  locale = 'vi-VN',
  options: FormatSignedAmountOptions = {},
): string {
  const { showPlus = true } = options;
  const amount = toDecimal(value);

  if (amount.isZero()) {
    return formatCurrency(amount, currency, locale);
  }

  const formattedAbs = formatCurrency(amount.abs(), currency, locale);
  if (amount.isNegative()) {
    return `-${formattedAbs}`;
  }

  return showPlus ? `+${formattedAbs}` : formattedAbs;
}

/** Alias matching Valence Web's formatSignedMoney naming. */
export const formatSignedMoney = formatSignedAmount;

/**
 * Sum a list of monetary values using Decimal precision.
 */
export function sumAmounts(values: readonly MoneyInput[]): Decimal {
  return values.reduce<Decimal>(
    (acc, current) => acc.plus(toDecimal(current)),
    new Decimal(0),
  );
}

/** Alias matching Valence Web's sumMoney naming. */
export const sumMoney = sumAmounts;

/**
 * Subtract subtrahend from minuend using Decimal precision.
 */
export function subtractAmount(
  minuend: MoneyInput,
  subtrahend: MoneyInput,
): Decimal {
  return toDecimal(minuend).minus(toDecimal(subtrahend));
}

/** Alias matching Valence Web's subtractMoney naming. */
export const subtractMoney = subtractAmount;

/**
 * Compute percentage `(part / total) * 100` rounded with ROUND_HALF_UP.
 * Returns 0 when total <= 0 or part <= 0.
 */
export function calculatePercentage(
  part: MoneyInput,
  total: MoneyInput,
  decimalPlaces = 1,
): number {
  const partDecimal = toDecimal(part);
  const totalDecimal = toDecimal(total);

  if (totalDecimal.lte(0) || partDecimal.lte(0)) {
    return 0;
  }

  return partDecimal
    .div(totalDecimal)
    .times(100)
    .toDecimalPlaces(decimalPlaces, Decimal.ROUND_HALF_UP)
    .toNumber();
}

/** Alias matching Valence Web's budgetPercentage naming. */
export function budgetPercentage(spent: MoneyInput, limit: MoneyInput): number {
  return calculatePercentage(spent, limit, 1);
}

/**
 * Compute percentages using the largest-remainder (Hamilton) method so that
 * all returned percentages sum to exactly 100 at the requested decimal precision.
 */
export function largestRemainderPercentages(
  values: readonly MoneyInput[],
  precision = 0,
): number[] {
  if (values.length === 0) {
    return [];
  }

  const decimals = values.map((value) => {
    const parsed = toDecimal(value);
    return parsed.isNegative() ? new Decimal(0) : parsed;
  });

  const total = decimals.reduce(
    (acc, current) => acc.plus(current),
    new Decimal(0),
  );

  if (total.lte(0)) {
    return decimals.map(() => 0);
  }

  const scale = new Decimal(10).pow(precision);
  const targetUnits = new Decimal(100).times(scale);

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

  return resultUnits.map((units) => units.div(scale).toNumber());
}
