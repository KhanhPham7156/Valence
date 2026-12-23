import type { TranslationKey } from '../../i18n/locales/en.ts';
import { isAdminUser, type AuthUser } from '../../stores/authStore.ts';

export type NavIconKey =
  | 'dashboard'
  | 'transactions'
  | 'accounts'
  | 'budgets'
  | 'recurring'
  | 'categories'
  | 'settings'
  | 'admin';

export interface NavItemConfig {
  to: string;
  label: string;
  labelKey: TranslationKey;
  heading: string;
  headingKey: TranslationKey;
  icon: NavIconKey;
  end?: boolean;
}

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    to: '/',
    label: 'Dashboard',
    labelKey: 'nav.dashboard',
    heading: 'Dashboard',
    headingKey: 'nav.dashboard',
    icon: 'dashboard',
    end: true,
  },
  {
    to: '/transactions',
    label: 'Transactions',
    labelKey: 'nav.transactions',
    heading: 'Transactions',
    headingKey: 'nav.transactions',
    icon: 'transactions',
  },
  {
    to: '/accounts',
    label: 'Accounts',
    labelKey: 'nav.accounts',
    heading: 'Accounts',
    headingKey: 'nav.accounts',
    icon: 'accounts',
  },
  {
    to: '/budgets',
    label: 'Budgets',
    labelKey: 'nav.budgets',
    heading: 'Budgets',
    headingKey: 'nav.budgets',
    icon: 'budgets',
  },
  {
    to: '/recurring',
    label: 'Recurring',
    labelKey: 'nav.recurring',
    heading: 'Recurring',
    headingKey: 'nav.recurring',
    icon: 'recurring',
  },
  {
    to: '/categories',
    label: 'Categories',
    labelKey: 'nav.categories',
    heading: 'Categories',
    headingKey: 'nav.categories',
    icon: 'categories',
  },
  {
    to: '/settings',
    label: 'Settings',
    labelKey: 'nav.settings',
    heading: 'Settings',
    headingKey: 'nav.settings',
    icon: 'settings',
  },
];

export const ADMIN_NAV_ITEM: NavItemConfig = {
  to: '/admin',
  label: 'Admin',
  labelKey: 'nav.admin',
  heading: 'Admin Console',
  headingKey: 'nav.adminConsole',
  icon: 'admin',
};

export function getVisibleNavItems(
  user: AuthUser | null | undefined,
): NavItemConfig[] {
  if (isAdminUser(user)) {
    return [...NAV_ITEMS, ADMIN_NAV_ITEM];
  }
  return [...NAV_ITEMS];
}

export function getPageTitle(pathname: string): string {
  const allItems = [...NAV_ITEMS, ADMIN_NAV_ITEM];
  const exact = allItems.find((item) => item.to === pathname);
  if (exact) {
    return exact.heading;
  }

  const prefixMatch = allItems.find(
    (item) => item.to !== '/' && pathname.startsWith(`${item.to}/`),
  );
  if (prefixMatch) {
    return prefixMatch.heading;
  }

  return 'Dashboard';
}
