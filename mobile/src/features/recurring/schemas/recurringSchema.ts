import { Decimal } from 'decimal.js';
import { z } from 'zod';

import type {
  CreateRecurringTransactionRequest,
  RecurringFrequency,
  RecurringTransaction,
  UpdateRecurringTransactionRequest,
} from '../../../types/domain';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY_RE = /^[A-Za-z]{3}$/;
const MIN_AMOUNT = new Decimal('0.01');
const MAX_INTEGER_DIGITS = 16;
const MAX_DECIMAL_PLACES = 2;

export const RECURRING_FREQUENCY_ORDER: readonly RecurringFrequency[] = [
  'WEEKLY',
  'MONTHLY',
];

export const RECURRING_FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
};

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
  const normalized = raw.trim().replaceAll(',', '').replaceAll(' ', '');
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

export const recurringFormSchema = z
  .object({
    type: z.enum(['EXPENSE', 'INCOME']),
    accountId: z.number().int().positive('Please select an account'),
    categoryId: z.number().int().positive('Please select a category'),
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
    currencyCode: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || CURRENCY_RE.test(val),
        'Currency code must be 3 letters (e.g. VND, USD)',
      )
      .optional(),
    frequency: z.enum(['WEEKLY', 'MONTHLY']),
    startDate: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || isValidIsoDate(val),
        'Enter a valid start date (YYYY-MM-DD)',
      )
      .optional(),
    endDate: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || isValidIsoDate(val),
        'Enter a valid end date (YYYY-MM-DD)',
      )
      .optional(),
    nextExecutionDate: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || isValidIsoDate(val),
        'Enter a valid next execution date (YYYY-MM-DD)',
      )
      .optional(),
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
      .max(1000, 'Description must not exceed 1000 characters')
      .optional(),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const start = data.startDate?.trim() || '';
    const end = data.endDate?.trim() || '';
    const next = data.nextExecutionDate?.trim() || '';

    const startValid = start.length > 0 && isValidIsoDate(start);
    const endValid = end.length > 0 && isValidIsoDate(end);
    const nextValid = next.length > 0 && isValidIsoDate(next);

    if (startValid && endValid && end < start) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'End date must not be before start date',
      });
    }

    if (nextValid && startValid && next < start) {
      ctx.addIssue({
        code: 'custom',
        path: ['nextExecutionDate'],
        message: 'Next execution date must not be before start date',
      });
    }

    if (nextValid && endValid && next > end) {
      ctx.addIssue({
        code: 'custom',
        path: ['nextExecutionDate'],
        message: 'Next execution date must not be after end date',
      });
    }
  });

export type RecurringFormValues = z.infer<typeof recurringFormSchema>;

function normalizeAmountString(raw: string): string {
  const parsed = parsePositiveAmount(raw);
  if (!parsed) {
    return raw.trim();
  }
  return parsed.toFixed();
}

function resolveCurrency(
  formCurrency?: string,
  fallbackCurrency?: string,
): string | undefined {
  const primary = formCurrency?.trim().toUpperCase();
  if (primary && CURRENCY_RE.test(primary)) {
    return primary;
  }
  const fallback = fallbackCurrency?.trim().toUpperCase();
  if (fallback && CURRENCY_RE.test(fallback)) {
    return fallback;
  }
  return undefined;
}

export function toCreateRecurringRequest(
  values: RecurringFormValues,
  currencyCode?: string,
): CreateRecurringTransactionRequest {
  const payload: CreateRecurringTransactionRequest = {
    accountId: values.accountId,
    categoryId: values.categoryId,
    amount: normalizeAmountString(values.amount),
    frequency: values.frequency,
    isActive: values.isActive,
  };

  const resolvedCurrency = resolveCurrency(values.currencyCode, currencyCode);
  if (resolvedCurrency) {
    payload.currencyCode = resolvedCurrency;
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

  const startDate = values.startDate?.trim();
  if (startDate) {
    payload.startDate = startDate;
  }

  const endDate = values.endDate?.trim();
  if (endDate) {
    payload.endDate = endDate;
  }

  return payload;
}

export function toUpdateRecurringRequest(
  values: RecurringFormValues,
  currencyCode?: string,
): UpdateRecurringTransactionRequest {
  const endDate = values.endDate?.trim();
  const payload: UpdateRecurringTransactionRequest = {
    accountId: values.accountId,
    categoryId: values.categoryId,
    amount: normalizeAmountString(values.amount),
    frequency: values.frequency,
    endDate: endDate || null,
    isActive: values.isActive,
  };

  const resolvedCurrency = resolveCurrency(values.currencyCode, currencyCode);
  if (resolvedCurrency) {
    payload.currencyCode = resolvedCurrency;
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

  const startDate = values.startDate?.trim();
  if (startDate) {
    payload.startDate = startDate;
  }

  const nextExecutionDate = values.nextExecutionDate?.trim();
  if (nextExecutionDate) {
    payload.nextExecutionDate = nextExecutionDate;
  }

  return payload;
}

export function toToggleRecurringActiveRequest(
  item: RecurringTransaction,
): UpdateRecurringTransactionRequest {
  const payload: UpdateRecurringTransactionRequest = {
    accountId: item.accountId,
    categoryId: item.categoryId,
    amount: new Decimal(item.amount).toFixed(),
    currencyCode: item.currencyCode,
    frequency: item.frequency,
    startDate: item.startDate,
    endDate: item.endDate,
    nextExecutionDate: item.nextExecutionDate,
    isActive: !item.isActive,
  };

  const merchant = item.merchant?.trim();
  if (merchant) {
    payload.merchant = merchant;
  }

  const location = item.location?.trim();
  if (location) {
    payload.location = location;
  }

  const description = item.description?.trim();
  if (description) {
    payload.description = description;
  }

  return payload;
}

export function recurringToFormValues(
  item: RecurringTransaction,
): RecurringFormValues {
  return {
    type: item.categoryType,
    accountId: item.accountId,
    categoryId: item.categoryId,
    amount: new Decimal(item.amount).toFixed(),
    currencyCode: item.currencyCode ?? '',
    frequency: item.frequency,
    startDate: item.startDate ? item.startDate.slice(0, 10) : '',
    endDate: item.endDate ? item.endDate.slice(0, 10) : '',
    nextExecutionDate: item.nextExecutionDate
      ? item.nextExecutionDate.slice(0, 10)
      : '',
    merchant: item.merchant ?? '',
    location: item.location ?? '',
    description: item.description ?? '',
    isActive: item.isActive,
  };
}
