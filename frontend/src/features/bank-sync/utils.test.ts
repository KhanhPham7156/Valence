import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Decimal from 'decimal.js';
import type { Account } from '../../types/domain.ts';
import type { BankAccountMapping } from './types.ts';
import {
  BANK_SYNC_INVALIDATION_KEYS,
  bankMappingFormSchema,
  buildWebhookUrl,
  computeBalanceDiscrepancy,
  invalidateBankSyncQueries,
  maskAccountNumber,
  pickDefaultBankAccountId,
  prioritizeBankAccounts,
  reconcileBalanceFormSchema,
} from './utils.ts';

function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: 1,
    userId: 10,
    name: 'Vietcombank',
    type: 'BANK',
    currencyCode: 'VND',
    initialBalance: '1000000',
    currentBalance: '1500000',
    icon: null,
    color: null,
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeMapping(
  overrides: Partial<BankAccountMapping> = {},
): BankAccountMapping {
  return {
    id: 1,
    userId: 10,
    accountId: 1,
    accountName: 'Vietcombank',
    accountCurrencyCode: 'VND',
    accountCurrentBalance: '1500000.00',
    provider: 'SEPAY',
    gateway: 'Vietcombank',
    accountNumber: '1017588888',
    subAccount: null,
    autoSyncEnabled: true,
    sepayBankAccountId: null,
    lastSyncedAt: null,
    lastApiTransactionId: null,
    lastReportedBalance: '1500000.00',
    lastReportedBalanceAt: null,
    balanceDiscrepancy: '0.00',
    apiSyncConfigured: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('buildWebhookUrl', () => {
  it('resolves relative API base URL against window origin', () => {
    assert.equal(
      buildWebhookUrl('/api/v1', 'https://app.valenceapp.dev'),
      'https://app.valenceapp.dev/api/v1/webhooks/sepay',
    );
    assert.equal(
      buildWebhookUrl('/api/v1/', 'https://app.valenceapp.dev/'),
      'https://app.valenceapp.dev/api/v1/webhooks/sepay',
    );
  });

  it('uses absolute API base URL directly without duplicating origin', () => {
    assert.equal(
      buildWebhookUrl(
        'https://api.valenceapp.dev/api/v1/',
        'https://app.valenceapp.dev',
      ),
      'https://api.valenceapp.dev/api/v1/webhooks/sepay',
    );
  });

  it('falls back cleanly when apiBaseUrl is blank', () => {
    assert.equal(
      buildWebhookUrl('', 'http://localhost:5173'),
      'http://localhost:5173/api/v1/webhooks/sepay',
    );
  });
});

describe('maskAccountNumber', () => {
  it('masks all digits except the last 4', () => {
    assert.equal(maskAccountNumber('1017588888'), '****8888');
    assert.equal(maskAccountNumber('  0901234567  '), '****4567');
  });

  it('handles short or empty account numbers safely', () => {
    assert.equal(maskAccountNumber('1234'), '1234');
    assert.equal(maskAccountNumber(''), '****');
  });
});

describe('computeBalanceDiscrepancy', () => {
  it('computes exact Decimal difference without floating-point drift', () => {
    const result = computeBalanceDiscrepancy('0.3', '0.1');
    assert.ok(result);
    assert.equal(result.discrepancy.eq(new Decimal('0.2')), true);
    assert.equal(result.hasDiscrepancy, true);
    assert.equal(result.isZero, false);
  });

  it('identifies zero discrepancy accurately', () => {
    const result = computeBalanceDiscrepancy('10500000.00', '10500000');
    assert.ok(result);
    assert.equal(result.discrepancy.isZero(), true);
    assert.equal(result.hasDiscrepancy, false);
    assert.equal(result.isZero, true);
  });

  it('handles negative discrepancy when Valence balance exceeds SePay reported balance', () => {
    const result = computeBalanceDiscrepancy('500000.00', '750000.00');
    assert.ok(result);
    assert.equal(result.discrepancy.eq(new Decimal('-250000')), true);
    assert.equal(result.hasDiscrepancy, true);
  });

  it('returns null when lastReportedBalance is null or undefined (e.g. MBBank)', () => {
    assert.equal(computeBalanceDiscrepancy(null, '1000000'), null);
    assert.equal(computeBalanceDiscrepancy(undefined, '1000000'), null);
  });
});

describe('prioritizeBankAccounts & pickDefaultBankAccountId', () => {
  it('places active BANK accounts first and selects first unmapped BANK account', () => {
    const accounts: Account[] = [
      makeAccount({ id: 1, name: 'Cash Wallet', type: 'CASH' }),
      makeAccount({ id: 2, name: 'Mapped Bank', type: 'BANK' }),
      makeAccount({ id: 3, name: 'Unmapped Bank', type: 'BANK' }),
      makeAccount({ id: 4, name: 'Inactive Bank', type: 'BANK', isActive: false }),
    ];
    const mappings: BankAccountMapping[] = [makeMapping({ accountId: 2 })];

    const prioritized = prioritizeBankAccounts(accounts);
    assert.deepEqual(
      prioritized.map((a) => a.id),
      [2, 3, 1, 4],
    );
    assert.equal(pickDefaultBankAccountId(accounts, mappings), 3);
  });
});

describe('bankMappingFormSchema', () => {
  it('accepts valid mapping form values and trims whitespace', () => {
    const parsed = bankMappingFormSchema.safeParse({
      accountId: '5',
      gateway: '  Vietcombank ',
      accountNumber: ' 1017588888 ',
      subAccount: ' ',
      autoSyncEnabled: true,
      sepayBankAccountId: 'ba-1',
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.accountId, '5');
      assert.equal(parsed.data.gateway, 'Vietcombank');
      assert.equal(parsed.data.accountNumber, '1017588888');
      assert.equal(parsed.data.subAccount, '');
    }
  });

  it('rejects blank accountNumber, missing accountId, or oversized fields', () => {
    assert.equal(
      bankMappingFormSchema.safeParse({
        accountId: '5',
        accountNumber: '   ',
        autoSyncEnabled: true,
      }).success,
      false,
    );

    assert.equal(
      bankMappingFormSchema.safeParse({
        accountId: '0',
        accountNumber: '1017588888',
        autoSyncEnabled: true,
      }).success,
      false,
    );

    assert.equal(
      bankMappingFormSchema.safeParse({
        accountId: '5',
        accountNumber: '1'.repeat(51),
        autoSyncEnabled: true,
      }).success,
      false,
    );
  });
});

describe('reconcileBalanceFormSchema', () => {
  it('accepts valid integer, negative, and 2-decimal amounts', () => {
    assert.equal(
      reconcileBalanceFormSchema.safeParse({ actualBalance: '12500000.50' })
        .success,
      true,
    );
    assert.equal(
      reconcileBalanceFormSchema.safeParse({ actualBalance: '0' }).success,
      true,
    );
    assert.equal(
      reconcileBalanceFormSchema.safeParse({ actualBalance: '-50000.25' })
        .success,
      true,
    );
  });

  it('rejects empty, non-numeric, or >2 decimal places values', () => {
    assert.equal(
      reconcileBalanceFormSchema.safeParse({ actualBalance: '' }).success,
      false,
    );
    assert.equal(
      reconcileBalanceFormSchema.safeParse({ actualBalance: 'abc' }).success,
      false,
    );
    assert.equal(
      reconcileBalanceFormSchema.safeParse({ actualBalance: '100.123' }).success,
      false,
    );
  });
});

describe('invalidateBankSyncQueries', () => {
  it('invalidates all 5 required query key families', async () => {
    const invalidated: readonly unknown[][] = [];
    const recorded: unknown[][] = [];
    await invalidateBankSyncQueries({
      invalidateQueries: async ({ queryKey }) => {
        recorded.push([...queryKey]);
      },
    });
    void invalidated;

    assert.deepEqual(
      recorded,
      BANK_SYNC_INVALIDATION_KEYS.map((k) => [k]),
    );
    assert.deepEqual(recorded, [
      ['bank-mappings'],
      ['accounts'],
      ['transactions'],
      ['analytics'],
      ['budgets'],
    ]);
  });
});
