import { Navigate, Outlet } from 'react-router-dom';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/authStore';

export function ProtectedRoute() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const hasSession = useAuthStore((state) => state.hasSession);
  const isHydrating = useAuthStore((state) => state.isHydrating);

  if (isHydrating || (hasSession && !isAuthenticated)) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Restoring session"
        className="space-y-4 p-4 sm:p-6"
      >
        <SkeletonCard />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
