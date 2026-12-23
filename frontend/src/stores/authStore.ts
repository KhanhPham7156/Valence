import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AuthUser {
  id: number;
  email: string;
  username?: string;
  fullName?: string;
  phoneNumber?: string;
  avatarUrl?: string;
  defaultCurrency?: string;
  /** @deprecated Prefer `defaultCurrency`; retained for backward compatibility. */
  currency?: string;
  language?: string;
  timezone?: string;
  role?: string;
  roles?: string[];
  emailVerified?: boolean;
  isActive?: boolean;
  lastLoginAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

function isAdminRoleValue(role: string | undefined): boolean {
  if (!role) return false;
  const normalized = role.trim().toUpperCase();
  return normalized === 'ROLE_ADMIN' || normalized === 'ADMIN';
}

export function isAdminUser(user: AuthUser | null | undefined): boolean {
  if (!user) {
    return false;
  }
  if (isAdminRoleValue(user.role)) {
    return true;
  }
  if (Array.isArray(user.roles)) {
    return user.roles.some((role) => isAdminRoleValue(role));
  }
  return false;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  hasSession: boolean;
  isHydrating: boolean;
  setTokens: (accessToken: string, refreshToken?: string | null) => void;
  setUser: (user: AuthUser | null) => void;
  setHydrating: (isHydrating: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
      hasSession: false,
      isHydrating: false,
      setTokens: (accessToken, refreshToken = null) =>
        set({
          accessToken,
          refreshToken,
          isAuthenticated: true,
          hasSession: true,
        }),
      setUser: (user) => set({ user }),
      setHydrating: (isHydrating) => set({ isHydrating }),
      logout: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          isAuthenticated: false,
          hasSession: false,
          isHydrating: false,
        }),
    }),
    {
      name: 'finance-tracker-auth',
      // Never persist accessToken or refreshToken to localStorage (XSS hardening).
      // Refresh tokens are managed via HttpOnly cookies for web clients.
      partialize: (state) => ({
        user: state.user,
        hasSession: state.hasSession,
      }),
    },
  ),
);
