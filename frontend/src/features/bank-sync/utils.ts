import Decimal from 'decimal.js';
import { z } from 'zod';
import { subtractMoney, type MoneyInput } from '../../lib/money.ts';
import type { Account } from '../../types/domain.ts';
import type { BankAccountMapping } from './types.ts';

export const BANK_SYNC_INVALIDATION_KEYS = [
  'bank-mappings',
  'accounts',
  'transactions',
  'analytics',
  'budgets',
] as const;

export interface QueryInvalidator {
  invalidateQueries: (options: {
    queryKey: readonly unknown[];
  }) => Promise<unknown> | void;
}

export async function invalidateBankSyncQueries(
  queryClient: QueryInvalidator,
): Promise<void> {
  await Promise.all(
    BANK_SYNC_INVALIDATION_KEYS.map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
}

export function buildWebhookUrl(
  apiBaseUrl: string | undefined,
  origin: string,
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const trimmedBase = (apiBaseUrl ?? '').trim();

  if (!trimmedBase) {
    return `${cleanOrigin}/api/v1/webhooks/sepay`;
  }

  if (/^https?:\/\//i.test(trimmedBase)) {
    return `${trimmedBase.replace(/\/+$/, '')}/webhooks/sepay`;
  }

  const normalizedPath = trimmedBase.startsWith('/')
    ? trimmedBase.replace(/\/+$/, '')
    : `/${trimmedBase.replace(/\/+$/, '')}`;

  return `${cleanOrigin}${normalizedPath}/webhooks/sepay`;
}

export function maskAccountNumber(accountNumber: string): string {
  const trimmed = accountNumber.trim();
  if (!trimmed) {
    return '****';
  }
  if (trimmed.length <= 4) {
    return trimmed;
  }
  return `****${trimmed.slice(-4)}`;
}

export interface BalanceDiscrepancyResult {
  discrepancy: Decimal;
  hasDiscrepancy: boolean;
  isZero: boolean;
}

export function computeBalanceDiscrepancy(
  lastReportedBalance: MoneyInput | null | undefined,
  accountCurrentBalance: MoneyInput,
): BalanceDiscrepancyResult | null {
  if (lastReportedBalance === null || lastReportedBalance === undefined) {
    return null;
  }
  const discrepancy = subtractMoney(lastReportedBalance, accountCurrentBalance);
  const isZero = discrepancy.isZero();
  return {
    discrepancy,
    hasDiscrepancy: !isZero,
    isZero,
  };
}

export function prioritizeBankAccounts(
  accounts: readonly Account[],
): Account[] {
  return [...accounts].sort((a, b) => {
    const aActive = a.isActive ? 0 : 1;
    const bActive = b.isActive ? 0 : 1;
    if (aActive !== bActive) {
      return aActive - bActive;
    }

    const aIsBank = a.type === 'BANK' ? 0 : 1;
    const bIsBank = b.type === 'BANK' ? 0 : 1;
    if (aIsBank !== bIsBank) {
      return aIsBank - bIsBank;
    }

    return 0;
  });
}

export function pickDefaultBankAccountId(
  accounts: readonly Account[],
  mappings: readonly BankAccountMapping[],
): number | null {
  const mappedIds = new Set(mappings.map((m) => m.accountId));
  const prioritized = prioritizeBankAccounts(accounts);

  const unmappedActiveBank = prioritized.find(
    (acc) => acc.isActive && acc.type === 'BANK' && !mappedIds.has(acc.id),
  );
  if (unmappedActiveBank) {
    return unmappedActiveBank.id;
  }

  const unmappedActive = prioritized.find(
    (acc) => acc.isActive && !mappedIds.has(acc.id),
  );
  if (unmappedActive) {
    return unmappedActive.id;
  }

  return prioritized[0]?.id ?? null;
}

export function formatSyncTimestamp(value: string | null): string {
  if (!value) {
    return 'Never synced';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

const POSITIVE_INT_STRING_REGEX = /^[1-9]\d*$/;
const SIGNED_DIGITS_16_2_REGEX = /^-?\d{1,16}(\.\d{1,2})?$/;

export const bankMappingFormSchema = z.object({
  accountId: z
    .string()
    .trim()
    .refine(
      (val) => POSITIVE_INT_STRING_REGEX.test(val),
      'Please select a Valence account',
    ),
  gateway: z
    .string()
    .trim()
    .max(60, 'Bank / gateway name must not exceed 60 characters')
    .optional(),
  accountNumber: z
    .string()
    .trim()
    .min(1, 'Bank account number is required')
    .max(50, 'Account number must not exceed 50 characters'),
  subAccount: z
    .string()
    .trim()
    .max(50, 'Sub-account / VA must not exceed 50 characters')
    .optional(),
  autoSyncEnabled: z.boolean(),
  sepayBankAccountId: z
    .string()
    .trim()
    .max(64, 'SePay bank account ID must not exceed 64 characters')
    .optional(),
});

export type BankMappingFormValues = z.infer<typeof bankMappingFormSchema>;

export const reconcileBalanceFormSchema = z.object({
  actualBalance: z
    .string()
    .trim()
    .min(1, 'Actual balance is required')
    .refine((val) => SIGNED_DIGITS_16_2_REGEX.test(val), {
      message: 'Balance must have up to 16 integer digits and 2 decimal places',
    })
    .refine((val) => {
      try {
        return new Decimal(val).isFinite();
      } catch {
        return false;
      }
    }, 'Please enter a valid monetary amount'),
});

export type ReconcileBalanceFormValues = z.infer<
  typeof reconcileBalanceFormSchema
>;
