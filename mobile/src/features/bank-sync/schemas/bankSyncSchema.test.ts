import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Account } from '../../../types/domain';
import type { BankAccountMappingResponse } from '../types.ts';
import {
  bankMappingFormSchema,
  buildWebhookUrl,
  calculateDiscrepancy,
  hasBalanceDiscrepancy,
  mappingToFormValues,
  maskAccountNumber,
  reconcileBalanceFormSchema,
  sortAccountsForBankMapping,
  toCreateBankMappingRequest,
  toReconcileBalanceRequest,
  toUpdateBankMappingRequest,
} from './bankSyncSchema.ts';

function makeAccount(overrides: Partial<Account>): Account {
  return {
    id: 1,
    userId: 1,
    name: 'Wallet',
    type: 'CASH',
    currencyCode: 'VND',
    initialBalance: '0',
    currentBalance: '0',
    icon: null,
    color: null,
    isActive: true,
    createdAt: '2026-12-01T00:00:00',
    updatedAt: '2026-12-01T00:00:00',
    ...overrides,
  };
}

function makeMapping(
  overrides: Partial<BankAccountMappingResponse> = {},
): BankAccountMappingResponse {
  return {
    id: 5,
    userId: 1,
    accountId: 10,
    accountName: 'Vietcombank',
    accountCurrencyCode: 'VND',
    accountCurrentBalance: '1000000.00',
    provider: 'SEPAY',
    gateway: 'Vietcombank',
    accountNumber: '1017588888',
    subAccount: null,
    autoSyncEnabled: true,
    sepayBankAccountId: 'ba-uuid-1',
    lastSyncedAt: null,
    lastApiTransactionId: null,
    lastReportedBalance: '1050000.00',
    lastReportedBalanceAt: null,
    balanceDiscrepancy: '50000.00',
    apiSyncConfigured: true,
    createdAt: '2026-12-20T00:00:00',
    updatedAt: '2026-12-20T00:00:00',
    ...overrides,
  };
}

describe('bankSyncSchema & helpers', () => {
  it('validates bankMappingFormSchema and maps Create/Update requests cleanly', () => {
    const parsed = bankMappingFormSchema.parse({
      accountId: 10,
      gateway: '  Vietcombank  ',
      accountNumber: ' 1017588888 ',
      subAccount: '  ',
      autoSyncEnabled: true,
      sepayBankAccountId: ' ba-uuid-1 ',
    });

    assert.deepEqual(toCreateBankMappingRequest(parsed), {
      accountId: 10,
      provider: 'SEPAY',
      gateway: 'Vietcombank',
      accountNumber: '1017588888',
      autoSyncEnabled: true,
      sepayBankAccountId: 'ba-uuid-1',
    });

    assert.deepEqual(toUpdateBankMappingRequest(parsed), {
      gateway: 'Vietcombank',
      accountNumber: '1017588888',
      subAccount: '',
      autoSyncEnabled: true,
      sepayBankAccountId: 'ba-uuid-1',
    });
  });

  it('rejects missing accountId or blank accountNumber and oversized fields', () => {
    const result = bankMappingFormSchema.safeParse({
      accountId: 0,
      gateway: 'x'.repeat(61),
      accountNumber: '   ',
      subAccount: 'y'.repeat(51),
      autoSyncEnabled: true,
    });

    assert.equal(result.success, false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join('.'));
      assert.ok(paths.includes('accountId'));
      assert.ok(paths.includes('gateway'));
      assert.ok(paths.includes('accountNumber'));
      assert.ok(paths.includes('subAccount'));
    }
  });

  it('converts BankAccountMappingResponse to edit form defaults', () => {
    const mapping = makeMapping({ subAccount: 'VA123' });
    assert.deepEqual(mappingToFormValues(mapping), {
      accountId: 10,
      gateway: 'Vietcombank',
      accountNumber: '1017588888',
      subAccount: 'VA123',
      autoSyncEnabled: true,
      sepayBankAccountId: 'ba-uuid-1',
    });
  });

  it('validates reconcileBalanceFormSchema and formats Decimal actualBalance', () => {
    const valid = reconcileBalanceFormSchema.parse({
      actualBalance: ' 12,500,000.75 ',
    });
    assert.deepEqual(toReconcileBalanceRequest(valid), {
      actualBalance: '12500000.75',
    });

    const zero = reconcileBalanceFormSchema.parse({ actualBalance: '0' });
    assert.deepEqual(toReconcileBalanceRequest(zero), {
      actualBalance: '0',
    });

    const invalid = reconcileBalanceFormSchema.safeParse({
      actualBalance: 'not-a-number',
    });
    assert.equal(invalid.success, false);
  });

  it('calculates balance discrepancy with Decimal precision without float drift', () => {
    const diff = calculateDiscrepancy('100.30', '100.10');
    assert.ok(diff !== null);
    assert.equal(diff.toFixed(2), '0.20');
    assert.equal(hasBalanceDiscrepancy(diff), true);

    const exact = calculateDiscrepancy('10500000.00', '10500000');
    assert.ok(exact !== null);
    assert.equal(exact.toFixed(2), '0.00');
    assert.equal(hasBalanceDiscrepancy(exact), false);

    assert.equal(calculateDiscrepancy(null, '500'), null);
    assert.equal(hasBalanceDiscrepancy(null), false);
  });

  it('builds webhook URL from apiBaseUrl with or without /api/v1 suffix', () => {
    assert.equal(
      buildWebhookUrl('https://api.valenceapp.dev/api/v1'),
      'https://api.valenceapp.dev/api/v1/webhooks/sepay',
    );
    assert.equal(
      buildWebhookUrl('https://api.valenceapp.dev/api/v1/'),
      'https://api.valenceapp.dev/api/v1/webhooks/sepay',
    );
    assert.equal(
      buildWebhookUrl('http://localhost:8080'),
      'http://localhost:8080/api/v1/webhooks/sepay',
    );
  });

  it('masks account numbers safely and prioritizes BANK accounts', () => {
    assert.equal(maskAccountNumber('1017588888'), '******8888');
    assert.equal(maskAccountNumber('1234'), '1234');
    assert.equal(maskAccountNumber(''), '');

    const sorted = sortAccountsForBankMapping([
      makeAccount({ id: 1, name: 'Cash', type: 'CASH' }),
      makeAccount({ id: 2, name: 'ACB', type: 'BANK' }),
      makeAccount({ id: 3, name: 'MoMo', type: 'E_WALLET' }),
      makeAccount({ id: 4, name: 'MBBank', type: 'BANK' }),
    ]);

    assert.deepEqual(
      sorted.map((a) => a.id),
      [2, 4, 1, 3],
    );
  });
});
