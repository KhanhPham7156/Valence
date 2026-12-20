import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Decimal } from 'decimal.js';

import {
  budgetPercentage,
  calculatePercentage,
  formatCurrency,
  formatSignedAmount,
  largestRemainderPercentages,
  parseMoneyInput,
  subtractAmount,
  sumAmounts,
  toDecimal,
} from './money.ts';

describe('mobile money helpers', () => {
  it('converts string, number, and Decimal values without precision loss', () => {
    assert.equal(toDecimal('123.45').toString(), '123.45');
    assert.equal(toDecimal(new Decimal('0.1')).plus('0.2').toString(), '0.3');
  });

  it('safely parses user money input strings and rejects invalid input', () => {
    assert.equal(parseMoneyInput('1250.50')?.toString(), '1250.5');
    assert.equal(parseMoneyInput('  1,250.50  ')?.toString(), '1250.5');
    assert.equal(parseMoneyInput('1,234,567.89')?.toString(), '1234567.89');
    assert.equal(parseMoneyInput('-42.10')?.toString(), '-42.1');
    assert.equal(parseMoneyInput(''), null);
    assert.equal(parseMoneyInput('   '), null);
    assert.equal(parseMoneyInput('abc'), null);
    assert.equal(parseMoneyInput('NaN'), null);
    assert.equal(parseMoneyInput('Infinity'), null);
  });

  it('formats currency with Intl.NumberFormat for USD and VND', () => {
    assert.equal(formatCurrency('1250.5', 'USD', 'en-US'), '$1,250.50');
    const vnd = formatCurrency('50000', 'VND', 'vi-VN');
    assert.ok(vnd.includes('50.000'));
  });

  it('formats signed amounts with explicit + and - prefixes', () => {
    assert.equal(formatSignedAmount('250.75', 'USD', 'en-US'), '+$250.75');
    assert.equal(formatSignedAmount('-80.5', 'USD', 'en-US'), '-$80.50');
    assert.equal(formatSignedAmount('0', 'USD', 'en-US'), '$0.00');
    assert.equal(formatSignedAmount(new Decimal(0).neg(), 'USD', 'en-US'), '$0.00');
    assert.ok(!formatCurrency(new Decimal(0).neg(), 'VND', 'vi-VN').includes('-'));
    assert.equal(
      formatSignedAmount('250.75', 'USD', 'en-US', { showPlus: false }),
      '$250.75',
    );
  });

  it('sums and subtracts monetary values with Decimal precision', () => {
    assert.equal(sumAmounts([]).toString(), '0');
    assert.equal(sumAmounts(['0.1', '0.2', 0.3]).toString(), '0.6');
    assert.equal(sumAmounts(['100.50', '-25.25', '10.00']).toString(), '85.25');

    assert.equal(subtractAmount('0.3', '0.1').toString(), '0.2');
    assert.equal(subtractAmount('100.00', '125.50').toString(), '-25.5');
  });

  it('calculates percentages safely including zero/negative totals', () => {
    assert.equal(calculatePercentage('400', '1000'), 40);
    assert.equal(calculatePercentage('1250', '1000'), 125);
    assert.equal(calculatePercentage('333', '1000'), 33.3);
    assert.equal(calculatePercentage('100', '0'), 0);
    assert.equal(calculatePercentage('100', '-50'), 0);
    assert.equal(calculatePercentage('-20', '100'), 0);
    assert.equal(budgetPercentage('800', '1000'), 80);
  });

  it('computes largestRemainderPercentages summing exactly to 100', () => {
    assert.deepEqual(largestRemainderPercentages([]), []);
    assert.deepEqual(largestRemainderPercentages(['0', '0', '0']), [0, 0, 0]);

    const thirds = largestRemainderPercentages(['1', '1', '1']);
    assert.deepEqual(thirds, [34, 33, 33]);
    assert.equal(
      thirds.reduce((acc, n) => acc + n, 0),
      100,
    );

    const tenths = largestRemainderPercentages(['1', '1', '1'], 1);
    assert.deepEqual(tenths, [33.4, 33.3, 33.3]);
    assert.equal(sumAmounts(tenths).toString(), '100');

    assert.deepEqual(largestRemainderPercentages(['-10', '50', '50']), [0, 50, 50]);
  });
});
