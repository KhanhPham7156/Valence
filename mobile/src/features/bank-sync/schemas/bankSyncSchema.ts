import { Decimal } from 'decimal.js';
import { z } from 'zod';

import type { MoneyAmount } from '../../../types/api';
import type { Account } from '../../../types/domain';
import type {
  BankAccountMappingResponse,
  CreateBankAccountMappingRequest,
  ReconcileBalanceRequest,
  UpdateBankAccountMappingRequest,
} from '../types';

export function parseDecimalBalance(raw: string): Decimal | null {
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

export const bankMappingFormSchema = z.object({
  accountId: z
    .number({ error: 'Please select a Valence wallet' })
    .int('Please select a Valence wallet')
    .positive('Please select a Valence wallet'),
  gateway: z
    .string()
    .trim()
    .max(60, 'Bank gateway must not exceed 60 characters')
    .optional(),
  accountNumber: z
    .string()
    .trim()
    .min(1, 'Bank account number is required')
    .max(50, 'Account number must not exceed 50 characters'),
  subAccount: z
    .string()
    .trim()
    .max(50, 'Sub-account must not exceed 50 characters')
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
    .min(1, 'Actual bank balance is required')
    .superRefine((value, ctx) => {
      if (!parseDecimalBalance(value)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Enter a valid numeric balance',
        });
      }
    }),
});

export type ReconcileBalanceFormValues = z.infer<
  typeof reconcileBalanceFormSchema
>;

export function toCreateBankMappingRequest(
  values: BankMappingFormValues,
): CreateBankAccountMappingRequest {
  const payload: CreateBankAccountMappingRequest = {
    accountId: values.accountId,
    provider: 'SEPAY',
    accountNumber: values.accountNumber.trim(),
    autoSyncEnabled: values.autoSyncEnabled,
  };

  const gateway = values.gateway?.trim();
  if (gateway) {
    payload.gateway = gateway;
  }

  const subAccount = values.subAccount?.trim();
  if (subAccount) {
    payload.subAccount = subAccount;
  }

  const sepayBankAccountId = values.sepayBankAccountId?.trim();
  if (sepayBankAccountId) {
    payload.sepayBankAccountId = sepayBankAccountId;
  }

  return payload;
}

export function toUpdateBankMappingRequest(
  values: BankMappingFormValues,
): UpdateBankAccountMappingRequest {
  const payload: UpdateBankAccountMappingRequest = {
    gateway: values.gateway?.trim() ?? '',
    accountNumber: values.accountNumber.trim(),
    subAccount: values.subAccount?.trim() ?? '',
    autoSyncEnabled: values.autoSyncEnabled,
  };

  const sepayBankAccountId = values.sepayBankAccountId?.trim();
  if (sepayBankAccountId) {
    payload.sepayBankAccountId = sepayBankAccountId;
  }

  return payload;
}

export function mappingToFormValues(
  mapping: BankAccountMappingResponse,
): BankMappingFormValues {
  return {
    accountId: mapping.accountId,
    gateway: mapping.gateway ?? '',
    accountNumber: mapping.accountNumber,
    subAccount: mapping.subAccount ?? '',
    autoSyncEnabled: mapping.autoSyncEnabled,
    sepayBankAccountId: mapping.sepayBankAccountId ?? '',
  };
}

export function toReconcileBalanceRequest(
  values: ReconcileBalanceFormValues,
): ReconcileBalanceRequest {
  const parsed = parseDecimalBalance(values.actualBalance);
  return {
    actualBalance: parsed ? parsed.toFixed() : '0',
  };
}

export function calculateDiscrepancy(
  lastReportedBalance: MoneyAmount | null | undefined,
  currentBalance: MoneyAmount,
): Decimal | null {
  if (lastReportedBalance === null || lastReportedBalance === undefined) {
    return null;
  }

  try {
    const reported = new Decimal(lastReportedBalance);
    const current = new Decimal(currentBalance);
    if (!reported.isFinite() || !current.isFinite()) {
      return null;
    }
    return reported.minus(current);
  } catch {
    return null;
  }
}

export function hasBalanceDiscrepancy(discrepancy: Decimal | null): boolean {
  return discrepancy !== null && !discrepancy.isZero();
}

export function buildWebhookUrl(apiBaseUrl: string): string {
  const trimmed = apiBaseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return '/api/v1/webhooks/sepay';
  }
  if (trimmed.endsWith('/api/v1')) {
    return `${trimmed}/webhooks/sepay`;
  }
  return `${trimmed}/api/v1/webhooks/sepay`;
}

export function maskAccountNumber(accountNumber: string): string {
  const trimmed = accountNumber.trim();
  if (!trimmed) {
    return '';
  }
  if (trimmed.length <= 4) {
    return trimmed;
  }
  return `${'*'.repeat(trimmed.length - 4)}${trimmed.slice(-4)}`;
}

export function sortAccountsForBankMapping(
  accounts: readonly Account[],
): Account[] {
  return [...accounts].sort((a, b) => {
    const aBank = a.type === 'BANK' ? 0 : 1;
    const bBank = b.type === 'BANK' ? 0 : 1;
    if (aBank !== bBank) {
      return aBank - bBank;
    }
    if (a.isActive !== b.isActive) {
      return a.isActive ? -1 : 1;
    }
    return a.id - b.id;
  });
}
