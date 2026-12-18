import { Decimal } from 'decimal.js';

import type { SortDirection } from '../../../types/api';
import type {
  CategoryType,
  Transaction,
  TransactionQueryParams,
} from '../../../types/domain';

export type TransactionSortBy = 'transactionDate' | 'amount' | 'createdAt';
export type TransactionSortDir = 'desc' | 'asc';

export interface TransactionFilterState {
  type?: CategoryType;
  accountId?: number;
  categoryId?: number;
  startDate?: string;
  endDate?: string;
  minAmount?: string;
  maxAmount?: string;
  sortBy: TransactionSortBy;
  sortDir: TransactionSortDir;
}

export const DEFAULT_TRANSACTION_FILTERS: TransactionFilterState = {
  sortBy: 'transactionDate',
  sortDir: 'desc',
};

export interface TransactionRouteParamsInput {
  accountId?: string | string[];
  categoryId?: string | string[];
  type?: string | string[];
}

export interface ParsedTransactionRouteParams {
  accountId?: number;
  categoryId?: number;
  type?: CategoryType;
  hasAnyParam: boolean;
  key: string;
}

function firstRouteParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parsePositiveIntParam(raw?: string | string[]): number | undefined {
  const first = firstRouteParam(raw)?.trim();
  if (!first) {
    return undefined;
  }
  const parsed = Number(first);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function parseCategoryTypeParam(
  raw?: string | string[],
): CategoryType | undefined {
  const first = firstRouteParam(raw)?.trim().toUpperCase();
  if (first === 'INCOME' || first === 'EXPENSE') {
    return first;
  }
  return undefined;
}

export function parseTransactionRouteParams(
  raw: TransactionRouteParamsInput,
): ParsedTransactionRouteParams {
  const accountId = parsePositiveIntParam(raw.accountId);
  const categoryId = parsePositiveIntParam(raw.categoryId);
  const type = parseCategoryTypeParam(raw.type);

  return {
    accountId,
    categoryId,
    type,
    hasAnyParam:
      accountId !== undefined || categoryId !== undefined || type !== undefined,
    key: `${accountId ?? ''}|${categoryId ?? ''}|${type ?? ''}`,
  };
}

export function mergeTransactionRouteParams(
  prev: TransactionFilterState,
  parsed: ParsedTransactionRouteParams,
): TransactionFilterState {
  if (!parsed.hasAnyParam) {
    return prev;
  }

  return {
    ...DEFAULT_TRANSACTION_FILTERS,
    ...(parsed.accountId !== undefined ? { accountId: parsed.accountId } : {}),
    ...(parsed.categoryId !== undefined
      ? { categoryId: parsed.categoryId }
      : {}),
    ...(parsed.type !== undefined ? { type: parsed.type } : {}),
  };
}

export interface TransactionDateGroup {
  date: string;
  items: Transaction[];
}

export type DateRangePreset = 'THIS_MONTH' | 'LAST_30_DAYS' | 'THIS_YEAR';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayIsoDate(referenceDate = new Date()): string {
  return formatIsoDate(referenceDate);
}

export function isValidFilterDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  if (!isValidFilterDate(isoDate)) {
    return getTodayIsoDate();
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function getPresetDateRange(
  preset: DateRangePreset,
  referenceDate = new Date(),
): { startDate: string; endDate: string } {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();

  switch (preset) {
    case 'THIS_MONTH': {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      return {
        startDate: formatIsoDate(start),
        endDate: formatIsoDate(end),
      };
    }
    case 'LAST_30_DAYS': {
      const end = new Date(year, month, referenceDate.getDate());
      const start = new Date(year, month, referenceDate.getDate() - 29);
      return {
        startDate: formatIsoDate(start),
        endDate: formatIsoDate(end),
      };
    }
    case 'THIS_YEAR': {
      return {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
      };
    }
  }
}

function parseFilterDecimal(raw?: string): Decimal | null {
  const trimmed = raw?.trim().replaceAll(',', '');
  if (!trimmed) {
    return null;
  }
  try {
    const decimal = new Decimal(trimmed);
    return decimal.isFinite() ? decimal : null;
  } catch {
    return null;
  }
}

export function countActiveFilters(filters: TransactionFilterState): number {
  let count = 0;

  if (filters.type) count += 1;
  if (filters.accountId !== undefined) count += 1;
  if (filters.categoryId !== undefined) count += 1;
  if (filters.startDate?.trim() || filters.endDate?.trim()) count += 1;
  if (filters.minAmount?.trim() || filters.maxAmount?.trim()) count += 1;
  if (
    filters.sortBy !== DEFAULT_TRANSACTION_FILTERS.sortBy ||
    filters.sortDir !== DEFAULT_TRANSACTION_FILTERS.sortDir
  ) {
    count += 1;
  }

  return count;
}

export function validateFilterDraft(filters: TransactionFilterState): string | null {
  const startDate = filters.startDate?.trim() || '';
  const endDate = filters.endDate?.trim() || '';

  if (startDate && !isValidFilterDate(startDate)) {
    return 'Start date must be a valid YYYY-MM-DD date.';
  }
  if (endDate && !isValidFilterDate(endDate)) {
    return 'End date must be a valid YYYY-MM-DD date.';
  }
  if (startDate && endDate && startDate > endDate) {
    return 'Start date cannot be after end date.';
  }

  const rawMin = filters.minAmount?.trim() || '';
  const rawMax = filters.maxAmount?.trim() || '';
  const minDec = rawMin ? parseFilterDecimal(rawMin) : null;
  const maxDec = rawMax ? parseFilterDecimal(rawMax) : null;

  if (rawMin && (!minDec || minDec.isNegative())) {
    return 'Minimum amount must be a valid non-negative number.';
  }
  if (rawMax && (!maxDec || maxDec.isNegative())) {
    return 'Maximum amount must be a valid non-negative number.';
  }
  if (minDec && maxDec && minDec.gt(maxDec)) {
    return 'Minimum amount cannot exceed maximum amount.';
  }

  return null;
}

export function buildTransactionQueryParams(
  filters: TransactionFilterState,
  search: string,
  page: number,
  size: number,
): TransactionQueryParams {
  const params: TransactionQueryParams = {
    page,
    size,
    sortBy: filters.sortBy,
    sortDir: filters.sortDir as SortDirection,
  };

  if (filters.type) {
    params.type = filters.type;
  }
  if (filters.accountId !== undefined) {
    params.accountId = filters.accountId;
  }
  if (filters.categoryId !== undefined) {
    params.categoryId = filters.categoryId;
  }

  const startDate = filters.startDate?.trim();
  if (startDate) {
    params.startDate = startDate;
  }

  const endDate = filters.endDate?.trim();
  if (endDate) {
    params.endDate = endDate;
  }

  const minDec = parseFilterDecimal(filters.minAmount);
  if (minDec && !minDec.isNegative()) {
    params.minAmount = minDec.toFixed();
  }

  const maxDec = parseFilterDecimal(filters.maxAmount);
  if (maxDec && !maxDec.isNegative()) {
    params.maxAmount = maxDec.toFixed();
  }

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    params.search = trimmedSearch;
  }

  return params;
}

export function groupTransactionsByDate(
  transactions: readonly Transaction[],
): TransactionDateGroup[] {
  const groups: TransactionDateGroup[] = [];
  const byDate = new Map<string, TransactionDateGroup>();

  for (const tx of transactions) {
    const dateKey = tx.transactionDate.slice(0, 10);
    let group = byDate.get(dateKey);
    if (!group) {
      group = { date: dateKey, items: [] };
      byDate.set(dateKey, group);
      groups.push(group);
    }
    group.items.push(tx);
  }

  return groups;
}

export function formatTransactionDateHeader(
  isoDate: string,
  todayIso = getTodayIsoDate(),
): string {
  if (isoDate === todayIso) {
    return 'Today';
  }
  if (isoDate === shiftIsoDate(todayIso, -1)) {
    return 'Yesterday';
  }
  if (!isValidFilterDate(isoDate)) {
    return isoDate;
  }

  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const currentYear = Number(todayIso.slice(0, 4));

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(y !== currentYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(dt);
}
