import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AdminRoute } from '@/components/layout/AdminRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { routeLoaders } from './routeLoaders';

const AccountsPage = lazy(routeLoaders['/accounts']);
const AdminPage = lazy(routeLoaders['/admin']);
const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({
    default: m.LoginPage,
  })),
);
const RegisterPage = lazy(() =>
  import('@/features/auth/pages/RegisterPage').then((m) => ({
    default: m.RegisterPage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/pages/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
);
const VerifyEmailPage = lazy(() =>
  import('@/features/auth/pages/VerifyEmailPage').then((m) => ({
    default: m.VerifyEmailPage,
  })),
);
const BudgetsPage = lazy(routeLoaders['/budgets']);
const RecurringPage = lazy(routeLoaders['/recurring']);
const CategoriesPage = lazy(routeLoaders['/categories']);
const DashboardPage = lazy(routeLoaders['/']);
const SettingsPage = lazy(routeLoaders['/settings']);
const TransactionsPage = lazy(routeLoaders['/transactions']);

export { preloadDashboard, preloadRoute } from './routeLoaders';

const routeFallback = (
  <div
    role="status"
    aria-live="polite"
    aria-label="Loading page"
    className="space-y-4 p-4 sm:p-6"
  >
    <SkeletonCard />
    <SkeletonCard />
  </div>
);

function withSuspense(node: ReactNode) {
  return <Suspense fallback={routeFallback}>{node}</Suspense>;
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: withSuspense(<LoginPage />),
  },
  {
    path: '/register',
    element: withSuspense(<RegisterPage />),
  },
  {
    path: '/forgot-password',
    element: withSuspense(<ForgotPasswordPage />),
  },
  {
    path: '/reset-password',
    element: withSuspense(<ResetPasswordPage />),
  },
  {
    path: '/verify-email',
    element: withSuspense(<VerifyEmailPage />),
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: withSuspense(<DashboardPage />) },
          { path: '/transactions', element: withSuspense(<TransactionsPage />) },
          { path: '/accounts', element: withSuspense(<AccountsPage />) },
          { path: '/budgets', element: withSuspense(<BudgetsPage />) },
          { path: '/recurring', element: withSuspense(<RecurringPage />) },
          { path: '/categories', element: withSuspense(<CategoriesPage />) },
          { path: '/settings', element: withSuspense(<SettingsPage />) },
          {
            element: <AdminRoute />,
            children: [{ path: '/admin', element: withSuspense(<AdminPage />) }],
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
