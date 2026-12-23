import Decimal from 'decimal.js';
import { z } from 'zod';
import type {
  CreateRecurringTransactionRequest,
  RecurringFrequency,
  RecurringTransaction,
  UpdateRecurringTransactionRequest,
} from '../../../types/domain.ts';

export type RecurringStatusFilter = 'ALL' | 'ACTIVE' | 'PAUSED';

export const RECURRING_FREQUENCIES: readonly RecurringFrequency[] = [
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'YEARLY',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidPositiveDecimal(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return false;
  }
  try {
    const dec = new Decimal(trimmed);
    return dec.isFinite() && dec.gt(0);
  } catch {
    return false;
  }
}

export const recurringFormSchema = z
  .object({
    accountId: z
      .union([z.number(), z.string()])
      .transform((v) => Number(typeof v === 'string' ? v.trim() : v))
      .refine((v) => Number.isSafeInteger(v) && v > 0, 'Account is required'),
    categoryId: z
      .union([z.number(), z.string()])
      .transform((v) => Number(typeof v === 'string' ? v.trim() : v))
      .refine((v) => Number.isSafeInteger(v) && v > 0, 'Category is required'),
    amount: z
      .string()
      .trim()
      .refine(
        isValidPositiveDecimal,
        'Enter a positive amount with up to 2 decimal places',
      ),
    currencyCode: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine(
        (v) => v === '' || /^[A-Z]{3}$/.test(v),
        'Currency code must be 3 letters',
      )
      .optional()
      .or(z.literal('')),
    merchant: z
      .string()
      .trim()
      .max(255, 'Merchant must not exceed 255 characters')
      .optional()
      .or(z.literal('')),
    location: z
      .string()
      .trim()
      .max(255, 'Location must not exceed 255 characters')
      .optional()
      .or(z.literal('')),
    description: z.string().trim().optional().or(z.literal('')),
    frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']),
    startDate: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || ISO_DATE_RE.test(v),
        'Start date must be YYYY-MM-DD',
      )
      .optional()
      .or(z.literal('')),
    endDate: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || ISO_DATE_RE.test(v),
        'End date must be YYYY-MM-DD',
      )
      .optional()
      .or(z.literal('')),
    nextExecutionDate: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || ISO_DATE_RE.test(v),
        'Next execution date must be YYYY-MM-DD',
      )
      .optional()
      .or(z.literal('')),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.endDate >= data.startDate;
      }
      return true;
    },
    {
      path: ['endDate'],
      message: 'End date must be on or after start date',
    },
  );

export type RecurringFormInput = z.input<typeof recurringFormSchema>;
export type RecurringFormOutput = z.output<typeof recurringFormSchema>;

function normalizeOptional(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function toCreateRecurringPayload(
  values: RecurringFormOutput,
): CreateRecurringTransactionRequest {
  return {
    accountId: values.accountId,
    categoryId: values.categoryId,
    amount: new Decimal(values.amount).toFixed(2),
    currencyCode: normalizeOptional(values.currencyCode),
    merchant: normalizeOptional(values.merchant),
    location: normalizeOptional(values.location),
    description: normalizeOptional(values.description),
    frequency: values.frequency,
    startDate: normalizeOptional(values.startDate),
    endDate: normalizeOptional(values.endDate),
    isActive: values.isActive,
  };
}

export function toUpdateRecurringPayload(
  values: RecurringFormOutput,
): UpdateRecurringTransactionRequest {
  return {
    accountId: values.accountId,
    categoryId: values.categoryId,
    amount: new Decimal(values.amount).toFixed(2),
    currencyCode: normalizeOptional(values.currencyCode),
    merchant: normalizeOptional(values.merchant),
    location: normalizeOptional(values.location),
    description: normalizeOptional(values.description),
    frequency: values.frequency,
    startDate: normalizeOptional(values.startDate),
    endDate: normalizeOptional(values.endDate),
    nextExecutionDate: normalizeOptional(values.nextExecutionDate),
    isActive: values.isActive,
  };
}

export function filterRecurringTransactions(
  items: readonly RecurringTransaction[],
  search: string,
  statusFilter: RecurringStatusFilter,
): RecurringTransaction[] {
  const query = search.trim().toLowerCase();

  return items.filter((item) => {
    if (statusFilter === 'ACTIVE' && !item.isActive) return false;
    if (statusFilter === 'PAUSED' && item.isActive) return false;
    if (!query) return true;

    const haystacks = [
      item.merchant ?? '',
      item.description ?? '',
      item.categoryName,
      item.accountName,
      item.location ?? '',
      item.frequency,
    ];
    return haystacks.some((h) => h.toLowerCase().includes(query));
  });
}

export interface RecurringSummary {
  total: number;
  active: number;
  paused: number;
  nextDueDate: string | null;
}

export function summarizeRecurringTransactions(
  items: readonly RecurringTransaction[],
): RecurringSummary {
  let active = 0;
  let paused = 0;
  let nextDueDate: string | null = null;

  for (const item of items) {
    if (item.isActive) {
      active += 1;
      if (
        item.nextExecutionDate &&
        (!nextDueDate || item.nextExecutionDate < nextDueDate)
      ) {
        nextDueDate = item.nextExecutionDate;
      }
    } else {
      paused += 1;
    }
  }

  return {
    total: items.length,
    active,
    paused,
    nextDueDate,
  };
}
