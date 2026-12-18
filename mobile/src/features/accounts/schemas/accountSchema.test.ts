import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Account } from '../../../types/domain';
import {
  accountFormSchema,
  accountToFormValues,
  groupAccountsByType,
  sumActiveAccountBalances,
  toCreateAccountRequest,
  toUpdateAccountRequest,
} from './accountSchema.ts';

function makeAccount(overrides: Partial<Account>): Account {
  return {
    id: 1,
    userId: 1,
    name: 'Cash Wallet',
    type: 'CASH',
    currencyCode: 'VND',
    initialBalance: '100000',
    currentBalance: '100000',
    icon: null,
    color: null,
    isActive: true,
    createdAt: '2026-12-01T00:00:00',
    updatedAt: '2026-12-01T00:00:00',
    ...overrides,
  };
}

describe('accountSchema & helpers', () => {
  it('validates and maps CreateAccountRequest with decimal initialBalance and uppercase currency', () => {
    const parsed = accountFormSchema.parse({
      name: '  Vietcombank  ',
      type: 'BANK',
      currencyCode: ' vnd ',
      initialBalance: ' 1,500,000.25 ',
      color: '#2563EB',
    });

    assert.deepEqual(toCreateAccountRequest(parsed), {
      name: 'Vietcombank',
      type: 'BANK',
      currencyCode: 'VND',
      initialBalance: '1500000.25',
      color: '#2563EB',
    });
  });

  it('accepts zero initialBalance and omits initialBalance in UpdateAccountRequest', () => {
    const parsed = accountFormSchema.parse({
      name: 'Credit Card',
      type: 'CREDIT_CARD',
      currencyCode: 'USD',
      initialBalance: '0',
      color: '',
    });

    assert.deepEqual(toCreateAccountRequest(parsed), {
      name: 'Credit Card',
      type: 'CREDIT_CARD',
      currencyCode: 'USD',
      initialBalance: '0',
    });

    assert.deepEqual(toUpdateAccountRequest(parsed), {
      name: 'Credit Card',
      type: 'CREDIT_CARD',
      currencyCode: 'USD',
    });
  });

  it('rejects blank name, negative initialBalance, invalid currency, and invalid hex color', () => {
    const result = accountFormSchema.safeParse({
      name: '   ',
      type: 'CASH',
      currencyCode: 'US',
      initialBalance: '-50',
      color: 'blue',
    });

    assert.equal(result.success, false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join('.'));
      assert.ok(paths.includes('name'));
      assert.ok(paths.includes('currencyCode'));
      assert.ok(paths.includes('initialBalance'));
      assert.ok(paths.includes('color'));
    }
  });

  it('converts Account DTO into edit form defaults', () => {
    const acc = makeAccount({
      name: 'MoMo',
      type: 'E_WALLET',
      currencyCode: 'VND',
      initialBalance: '500000',
      color: '#D946EF',
    });

    assert.deepEqual(accountToFormValues(acc), {
      name: 'MoMo',
      type: 'E_WALLET',
      currencyCode: 'VND',
      initialBalance: '500000',
      color: '#D946EF',
    });
  });

  it('sums active balances with Decimal precision and groups accounts by type', () => {
    const accounts: Account[] = [
      makeAccount({ id: 1, type: 'BANK', currentBalance: '100.10', isActive: true }),
      makeAccount({ id: 2, type: 'BANK', currentBalance: '200.20', isActive: true }),
      makeAccount({ id: 3, type: 'CASH', currentBalance: '50.00', isActive: false }),
      makeAccount({ id: 4, type: 'E_WALLET', currentBalance: '25.05', isActive: true }),
    ];

    assert.equal(sumActiveAccountBalances(accounts).toFixed(2), '325.35');

    const groups = groupAccountsByType(accounts);
    assert.deepEqual(
      groups.map((g) => g.type),
      ['BANK', 'E_WALLET', 'CASH'],
    );
    assert.equal(groups[0].subtotal.toFixed(2), '300.30');
    assert.equal(groups[2].subtotal.toFixed(2), '0.00');
  });
});
