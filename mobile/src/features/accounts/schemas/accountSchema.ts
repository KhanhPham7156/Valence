import { Decimal } from 'decimal.js';
import { z } from 'zod';

import type {
  Account,
  AccountType,
  CreateAccountRequest,
  UpdateAccountRequest,
} from '../../../types/domain';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const CURRENCY_RE = /^[A-Za-z]{3}$/;

export const ACCOUNT_TYPE_ORDER: readonly AccountType[] = [
  'BANK',
  'E_WALLET',
  'CASH',
  'CREDIT_CARD',
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  BANK: 'Bank',
  E_WALLET: 'E-Wallet',
  CASH: 'Cash',
  CREDIT_CARD: 'Credit Card',
};

export interface AccountGroup {
  type: AccountType;
  label: string;
  accounts: Account[];
  subtotal: Decimal;
}

function parseNonNegativeBalance(raw: string): Decimal | null {
  const normalized = raw.trim().replaceAll(',', '');
  if (!normalized) {
    return null;
  }
  try {
    const decimal = new Decimal(normalized);
    if (!decimal.isFinite() || decimal.isNegative()) {
      return null;
    }
    return decimal;
  } catch {
    return null;
  }
}

export const accountFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Account name is required')
    .max(100, 'Account name must not exceed 100 characters'),
  type: z.enum(['CASH', 'BANK', 'E_WALLET', 'CREDIT_CARD']),
  currencyCode: z
    .string()
    .trim()
    .refine(
      (val) => val.length === 0 || CURRENCY_RE.test(val),
      'Currency code must be 3 letters (e.g. VND, USD)',
    )
    .optional(),
  initialBalance: z
    .string()
    .trim()
    .min(1, 'Initial balance is required')
    .superRefine((value, ctx) => {
      const parsed = parseNonNegativeBalance(value);
      if (!parsed) {
        ctx.addIssue({
          code: 'custom',
          message: 'Initial balance must be 0 or greater',
        });
      }
    }),
  icon: z
    .string()
    .trim()
    .max(50, 'Icon name must not exceed 50 characters')
    .optional(),
  color: z
    .string()
    .trim()
    .refine(
      (val) => val.length === 0 || HEX_COLOR_RE.test(val),
      'Color must be a 6-digit hex code (e.g. #2563EB)',
    )
    .optional(),
});

export type AccountFormValues = z.infer<typeof accountFormSchema>;

export function toCreateAccountRequest(
  values: AccountFormValues,
): CreateAccountRequest {
  const parsedBalance = parseNonNegativeBalance(values.initialBalance);
  const payload: CreateAccountRequest = {
    name: values.name.trim(),
    type: values.type,
    initialBalance: parsedBalance ? parsedBalance.toFixed() : '0',
  };

  const currency = values.currencyCode?.trim().toUpperCase();
  if (currency) {
    payload.currencyCode = currency;
  }

  const icon = values.icon?.trim();
  if (icon) {
    payload.icon = icon;
  }

  const color = values.color?.trim();
  if (color) {
    payload.color = color;
  }

  return payload;
}

export function toUpdateAccountRequest(
  values: AccountFormValues,
): UpdateAccountRequest {
  const payload: UpdateAccountRequest = {
    name: values.name.trim(),
    type: values.type,
  };

  const currency = values.currencyCode?.trim().toUpperCase();
  if (currency) {
    payload.currencyCode = currency;
  }

  const icon = values.icon?.trim();
  if (icon) {
    payload.icon = icon;
  }

  const color = values.color?.trim();
  if (color) {
    payload.color = color;
  }

  return payload;
}

export function accountToFormValues(account: Account): AccountFormValues {
  return {
    name: account.name,
    type: account.type,
    currencyCode: account.currencyCode,
    initialBalance: new Decimal(account.initialBalance).toFixed(),
    color: account.color ?? '',
  };
}

export function sumActiveAccountBalances(accounts: readonly Account[]): Decimal {
  return accounts.reduce<Decimal>((sum, account) => {
    if (!account.isActive) {
      return sum;
    }
    return sum.plus(new Decimal(account.currentBalance));
  }, new Decimal(0));
}

export function groupAccountsByType(accounts: readonly Account[]): AccountGroup[] {
  const buckets = new Map<AccountType, Account[]>();

  for (const account of accounts) {
    const list = buckets.get(account.type) ?? [];
    list.push(account);
    buckets.set(account.type, list);
  }

  const groups: AccountGroup[] = [];
  for (const type of ACCOUNT_TYPE_ORDER) {
    const items = buckets.get(type);
    if (!items || items.length === 0) {
      continue;
    }
    groups.push({
      type,
      label: ACCOUNT_TYPE_LABELS[type],
      accounts: items,
      subtotal: sumActiveAccountBalances(items),
    });
  }

  return groups;
}
