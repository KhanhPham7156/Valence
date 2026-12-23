import type { ComponentType } from 'react';

export type RouteComponentLoader = () => Promise<{
  default: ComponentType;
}>;

export const routeLoaders = {
  '/': () =>
    import('@/features/dashboard/pages/DashboardPage').then((m) => ({
      default: m.DashboardPage,
    })),
  '/transactions': () =>
    import('@/features/transactions/pages/TransactionsPage').then((m) => ({
      default: m.TransactionsPage,
    })),
  '/accounts': () =>
    import('@/features/accounts/pages/AccountsPage').then((m) => ({
      default: m.AccountsPage,
    })),
  '/budgets': () =>
    import('@/features/budgets/pages/BudgetsPage').then((m) => ({
      default: m.BudgetsPage,
    })),
  '/recurring': () =>
    import('@/features/recurring/pages/RecurringPage').then((m) => ({
      default: m.RecurringPage,
    })),
  '/categories': () =>
    import('@/features/categories/pages/CategoriesPage').then((m) => ({
      default: m.CategoriesPage,
    })),
  '/settings': () =>
    import('@/features/settings/pages/SettingsPage').then((m) => ({
      default: m.SettingsPage,
    })),
  '/admin': () =>
    import('@/features/admin/pages/AdminPage').then((m) => ({
      default: m.AdminPage,
    })),
} as const satisfies Record<string, RouteComponentLoader>;

export type PreloadableRoutePath = keyof typeof routeLoaders;

const preloadedRoutes = new Set<string>();
let rechartsPreloaded = false;

export function preloadRoute(
  path: string,
  loaders: Record<string, () => Promise<unknown>> = routeLoaders,
  cache: Set<string> = preloadedRoutes,
): void {
  const loader = loaders[path];
  if (!loader || cache.has(path)) {
    return;
  }

  cache.add(path);
  void loader().catch(() => {
    // Allow retry if a transient network error aborted the chunk request.
    cache.delete(path);
  });
}

export function preloadDashboard(): void {
  preloadRoute('/');

  if (!rechartsPreloaded) {
    rechartsPreloaded = true;
    void import('recharts').catch(() => {
      rechartsPreloaded = false;
    });
  }
}
