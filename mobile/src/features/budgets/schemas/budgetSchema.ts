import { Decimal } from 'decimal.js';
import { z } from 'zod';

import type {
  Budget,
  BudgetPeriod,
  Category,
  CreateBudgetRequest,
  UpdateBudgetRequest,
} from '../../../types/domain';
import type { MoneyAmount } from '../../../types/api';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY_RE = /^[A-Za-z]{3}$/;
const MIN_LIMIT = new Decimal('0.01');
const MAX_INTEGER_DIGITS = 16;
const MAX_DECIMAL_PLACES = 2;

export const BUDGET_PERIOD_ORDER: readonly BudgetPeriod[] = [
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'YEARLY',
];

export const BUDGET_PERIOD_LABELS: Record<BudgetPeriod, string> = {
  DAILY: 'Daily',
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  YEARLY: 'Yearly',
};

export type BudgetPeriodFilter = 'ALL' | BudgetPeriod;
export type BudgetThresholdStatus = 'SAFE' | 'WARNING' | 'EXCEEDED';

export interface BudgetThresholdState {
  status: BudgetThresholdStatus;
  percentage: number;
  cappedPercentage: number;
  remaining: Decimal;
  overAmount: Decimal;
  isOver: boolean;
}

export interface CurrencyBudgetSummary {
  currencyCode: string;
  budgetCount: number;
  totalLimit: Decimal;
  totalSpent: Decimal;
  totalRemaining: Decimal;
}

export interface BudgetsSummary {
  byCurrency: CurrencyBudgetSummary[];
  budgetCount: number;
  warningCount: number;
  exceededCount: number;
}

export interface FlatExpenseCategoryOption {
  id: number;
  name: string;
  label: string;
  parentId: number | null;
}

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

function parsePositiveLimit(raw: string): Decimal | null {
  const normalized = raw.trim().replaceAll(',', '').replaceAll(' ', '');
  if (!normalized) {
    return null;
  }
  try {
    const decimal = new Decimal(normalized);
    return decimal.isFinite() ? decimal : null;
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

export const budgetFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Budget name is required')
      .max(100, 'Budget name must not exceed 100 characters'),
    limitAmount: z
      .string()
      .trim()
      .min(1, 'Limit amount is required')
      .superRefine((value, ctx) => {
        const parsed = parsePositiveLimit(value);
        if (!parsed) {
          ctx.addIssue({
            code: 'custom',
            message: 'Enter a valid numeric limit amount',
          });
          return;
        }
        if (parsed.lt(MIN_LIMIT)) {
          ctx.addIssue({
            code: 'custom',
            message: 'Limit amount must be at least 0.01',
          });
          return;
        }
        if (!hasValidDigits(parsed)) {
          ctx.addIssue({
            code: 'custom',
            message:
              'Limit amount must have at most 16 integer digits and 2 decimal places',
          });
        }
      }),
    period: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']),
    categoryId: z.number().int().positive().nullable(),
    currencyCode: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || CURRENCY_RE.test(val),
        'Currency code must be 3 letters (e.g. VND, USD)',
      )
      .optional(),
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
    isActive: z.boolean(),
  })
  .refine(
    (data) => {
      const start = data.startDate?.trim() ?? '';
      const end = data.endDate?.trim() ?? '';
      if (start && end && isValidIsoDate(start) && isValidIsoDate(end)) {
        return end >= start;
      }
      return true;
    },
    {
      path: ['endDate'],
      message: 'End date must be on or after start date',
    },
  );

export type BudgetFormValues = z.infer<typeof budgetFormSchema>;

function normalizeLimit(raw: string): string {
  const parsed = parsePositiveLimit(raw);
  return parsed ? parsed.toFixed() : raw.trim();
}

export function toCreateBudgetRequest(
  values: BudgetFormValues,
): CreateBudgetRequest {
  const payload: CreateBudgetRequest = {
    categoryId: values.categoryId ?? null,
    name: values.name.trim(),
    limitAmount: normalizeLimit(values.limitAmount),
    period: values.period,
    isActive: values.isActive,
  };

  const currency = values.currencyCode?.trim().toUpperCase();
  if (currency) {
    payload.currencyCode = currency;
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

export function toUpdateBudgetRequest(
  values: BudgetFormValues,
): UpdateBudgetRequest {
  const endDate = values.endDate?.trim();
  const payload: UpdateBudgetRequest = {
    categoryId: values.categoryId ?? null,
    name: values.name.trim(),
    limitAmount: normalizeLimit(values.limitAmount),
    period: values.period,
    endDate: endDate ? endDate : null,
    isActive: values.isActive,
  };

  const currency = values.currencyCode?.trim().toUpperCase();
  if (currency) {
    payload.currencyCode = currency;
  }

  const startDate = values.startDate?.trim();
  if (startDate) {
    payload.startDate = startDate;
  }

  return payload;
}

export function budgetToFormValues(budget: Budget): BudgetFormValues {
  return {
    name: budget.name,
    limitAmount: new Decimal(budget.limitAmount).toFixed(),
    period: budget.period,
    categoryId: budget.categoryId ?? null,
    currencyCode: budget.currencyCode ?? '',
    startDate: budget.startDate ? budget.startDate.slice(0, 10) : '',
    endDate: budget.endDate ? budget.endDate.slice(0, 10) : '',
    isActive: budget.isActive,
  };
}

export function getBudgetThresholdState(
  spent: MoneyAmount | Decimal,
  limit: MoneyAmount | Decimal,
): BudgetThresholdState {
  const spentDecimal = new Decimal(spent);
  const limitDecimal = new Decimal(limit);

  const percentage =
    limitDecimal.gt(0) && spentDecimal.gt(0)
      ? spentDecimal
          .div(limitDecimal)
          .times(100)
          .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
          .toNumber()
      : 0;

  const isOver = spentDecimal.gt(limitDecimal);
  const isWarning =
    !isOver &&
    limitDecimal.gt(0) &&
    spentDecimal.times(100).gte(limitDecimal.times(80));

  const cappedPercentage = isOver
    ? 100
    : Math.min(100, Math.max(0, percentage));

  const remaining = limitDecimal.minus(spentDecimal);
  const overAmount = isOver ? spentDecimal.minus(limitDecimal) : new Decimal(0);

  let status: BudgetThresholdStatus = 'SAFE';
  if (isOver) {
    status = 'EXCEEDED';
  } else if (isWarning) {
    status = 'WARNING';
  }

  return {
    status,
    percentage,
    cappedPercentage,
    remaining,
    overAmount,
    isOver,
  };
}

export function formatDaysRemaining(daysRemaining: number): string {
  if (daysRemaining <= 0) {
    return 'Ends today';
  }
  if (daysRemaining === 1) {
    return '1 day left';
  }
  return `${daysRemaining} days left`;
}

export function filterBudgetsByPeriod(
  budgets: readonly Budget[],
  periodFilter: BudgetPeriodFilter,
): Budget[] {
  if (periodFilter === 'ALL') {
    return [...budgets];
  }
  return budgets.filter((budget) => budget.period === periodFilter);
}

export function summarizeBudgets(budgets: readonly Budget[]): BudgetsSummary {
  const groups = new Map<string, Budget[]>();
  let warningCount = 0;
  let exceededCount = 0;

  for (const budget of budgets) {
    const currency = (budget.currencyCode || 'VND').toUpperCase();
    const list = groups.get(currency);
    if (list) {
      list.push(budget);
    } else {
      groups.set(currency, [budget]);
    }

    const state = getBudgetThresholdState(
      budget.spentAmount,
      budget.limitAmount,
    );
    if (state.status === 'EXCEEDED') {
      exceededCount += 1;
    } else if (state.status === 'WARNING') {
      warningCount += 1;
    }
  }

  const byCurrency: CurrencyBudgetSummary[] = Array.from(groups.entries()).map(
    ([currencyCode, group]) => {
      const totalLimit = group.reduce(
        (acc, item) => acc.plus(new Decimal(item.limitAmount)),
        new Decimal(0),
      );
      const totalSpent = group.reduce(
        (acc, item) => acc.plus(new Decimal(item.spentAmount)),
        new Decimal(0),
      );
      const totalRemaining = totalLimit.minus(totalSpent);

      return {
        currencyCode,
        budgetCount: group.length,
        totalLimit,
        totalSpent,
        totalRemaining,
      };
    },
  );

  return {
    byCurrency,
    budgetCount: budgets.length,
    warningCount,
    exceededCount,
  };
}

export function flattenExpenseCategories(
  categories: readonly Pick<
    Category,
    'id' | 'name' | 'type' | 'parentId' | 'subcategories'
  >[],
): FlatExpenseCategoryOption[] {
  const options: FlatExpenseCategoryOption[] = [];
  const seen = new Set<number>();

  const appendNode = (
    node: Pick<
      Category,
      'id' | 'name' | 'type' | 'parentId' | 'subcategories'
    >,
    parentLabel?: string,
  ) => {
    if (seen.has(node.id)) {
      return;
    }
    seen.add(node.id);

    const label = parentLabel ? `${parentLabel} > ${node.name}` : node.name;
    if (node.type === 'EXPENSE') {
      options.push({
        id: node.id,
        name: node.name,
        label,
        parentId: node.parentId,
      });
    }

    if (node.subcategories && node.subcategories.length > 0) {
      for (const child of node.subcategories) {
        appendNode(child, label);
      }
    }
  };

  for (const category of categories) {
    appendNode(category);
  }

  return options;
}
