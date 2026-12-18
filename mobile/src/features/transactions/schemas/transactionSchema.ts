import { Decimal } from 'decimal.js';
import { z } from 'zod';

import type {
  CreateTransactionRequest,
  Transaction,
  UpdateTransactionRequest,
} from '../../../types/domain';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_AMOUNT = new Decimal('0.01');
const MAX_INTEGER_DIGITS = 16;
const MAX_DECIMAL_PLACES = 2;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function parsePositiveAmount(raw: string): Decimal | null {
  const normalized = raw.trim().replaceAll(',', '');
  if (!normalized) {
    return null;
  }

  try {
    const decimal = new Decimal(normalized);
    if (!decimal.isFinite()) {
      return null;
    }
    return decimal;
  } catch {
    return null;
  }
}

function hasValidDigits(decimal: Decimal): boolean {
  const fixed = decimal.abs().toFixed();
  const [intPart = '', fracPart = ''] = fixed.split('.');
  const normalizedInt = intPart.replace(/^0+/, '') || '0';
  return (
    normalizedInt.length <= MAX_INTEGER_DIGITS &&
    fracPart.length <= MAX_DECIMAL_PLACES
  );
}

export const transactionFormSchema = z.object({
  type: z.enum(['EXPENSE', 'INCOME']),
  amount: z
    .string()
    .trim()
    .min(1, 'Amount is required')
    .superRefine((value, ctx) => {
      const parsed = parsePositiveAmount(value);
      if (!parsed) {
        ctx.addIssue({
          code: 'custom',
          message: 'Enter a valid numeric amount',
        });
        return;
      }
      if (parsed.lt(MIN_AMOUNT)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Amount must be at least 0.01',
        });
        return;
      }
      if (!hasValidDigits(parsed)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Amount supports up to 16 digits and 2 decimal places',
        });
      }
    }),
  accountId: z
    .number()
    .int()
    .positive('Please select an account'),
  categoryId: z
    .number()
    .int()
    .positive('Please select a category'),
  transactionDate: z
    .string()
    .trim()
    .refine(isValidIsoDate, 'Enter a valid date (YYYY-MM-DD)'),
  merchant: z
    .string()
    .trim()
    .max(255, 'Merchant must not exceed 255 characters')
    .optional(),
  location: z
    .string()
    .trim()
    .max(255, 'Location must not exceed 255 characters')
    .optional(),
  description: z
    .string()
    .trim()
    .max(1000, 'Note must not exceed 1000 characters')
    .optional(),
});

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;

function normalizeAmountString(raw: string): string {
  const parsed = parsePositiveAmount(raw);
  if (!parsed) {
    return raw.trim();
  }
  return parsed.toFixed();
}

function buildBasePayload(
  values: TransactionFormValues,
  currencyCode?: string,
): CreateTransactionRequest {
  const payload: CreateTransactionRequest = {
    accountId: values.accountId,
    categoryId: values.categoryId,
    amount: normalizeAmountString(values.amount),
    transactionDate: values.transactionDate.trim(),
  };

  const trimmedCurrency = currencyCode?.trim().toUpperCase();
  if (trimmedCurrency && trimmedCurrency.length === 3) {
    payload.currencyCode = trimmedCurrency;
  }

  const merchant = values.merchant?.trim();
  if (merchant) {
    payload.merchant = merchant;
  }

  const location = values.location?.trim();
  if (location) {
    payload.location = location;
  }

  const description = values.description?.trim();
  if (description) {
    payload.description = description;
  }

  return payload;
}

export function toCreateTransactionRequest(
  values: TransactionFormValues,
  currencyCode?: string,
): CreateTransactionRequest {
  return buildBasePayload(values, currencyCode);
}

export function toUpdateTransactionRequest(
  values: TransactionFormValues,
  currencyCode?: string,
): UpdateTransactionRequest {
  return buildBasePayload(values, currencyCode);
}

export function transactionToFormValues(
  transaction: Transaction,
): TransactionFormValues {
  return {
    type: transaction.categoryType,
    amount: new Decimal(transaction.amount).toFixed(),
    accountId: transaction.accountId,
    categoryId: transaction.categoryId,
    transactionDate: transaction.transactionDate.slice(0, 10),
    merchant: transaction.merchant ?? '',
    location: transaction.location ?? '',
    description: transaction.description ?? '',
  };
}
