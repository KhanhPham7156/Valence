import { z } from 'zod';

import type { AuthUser } from '../../../stores/authStore.ts';
import type { UserProfile } from '../../../types/domain.ts';

export interface CuratedOption {
  value: string;
  label: string;
}

export const CURRENCY_OPTIONS: readonly CuratedOption[] = [
  { value: 'VND', label: 'VND — Vietnamese Dong' },
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'EUR', label: 'EUR — Euro' },
];

export const LANGUAGE_OPTIONS: readonly CuratedOption[] = [
  { value: 'en', label: 'English (en)' },
  { value: 'vi', label: 'Tiếng Việt (vi)' },
];

export const TIMEZONE_OPTIONS: readonly CuratedOption[] = [
  { value: 'Asia/Ho_Chi_Minh', label: 'Asia/Ho_Chi_Minh (GMT+7)' },
  { value: 'UTC', label: 'UTC (GMT+0)' },
  { value: 'America/New_York', label: 'America/New_York' },
  { value: 'Europe/London', label: 'Europe/London' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (GMT+9)' },
];

function isValidAvatarUrl(value: string): boolean {
  if (value.startsWith('/api/v1/users/avatars/')) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .max(255, 'Full name must not exceed 255 characters')
    .optional(),
  phoneNumber: z
    .string()
    .trim()
    .max(20, 'Phone number must not exceed 20 characters')
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(500, 'Avatar URL must not exceed 500 characters')
    .refine(
      (value) => value.length === 0 || isValidAvatarUrl(value),
      'Avatar URL must start with http://, https://, or /api/v1/users/avatars/',
    )
    .optional(),
  defaultCurrency: z
    .string()
    .trim()
    .max(10, 'Currency code must not exceed 10 characters')
    .optional(),
  language: z
    .string()
    .trim()
    .max(10, 'Language code must not exceed 10 characters')
    .optional(),
  timezone: z
    .string()
    .trim()
    .max(50, 'Timezone must not exceed 50 characters')
    .optional(),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required')
      .min(6, 'Current password must be at least 6 characters')
      .max(128, 'Password must not exceed 128 characters'),
    newPassword: z
      .string()
      .min(1, 'New password is required')
      .min(6, 'New password must be at least 6 characters')
      .max(128, 'Password must not exceed 128 characters'),
    confirmPassword: z
      .string()
      .min(1, 'Please confirm your new password')
      .min(6, 'Confirm password must be at least 6 characters')
      .max(128, 'Password must not exceed 128 characters'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export function toAuthUser(
  profile: UserProfile,
  existingUser?: AuthUser | null,
): AuthUser {
  return {
    id: profile.id,
    email: profile.email,
    username: profile.username,
    fullName: profile.fullName ?? undefined,
    phoneNumber: profile.phoneNumber ?? undefined,
    avatarUrl: profile.avatarUrl ?? undefined,
    defaultCurrency: profile.defaultCurrency,
    currency: profile.defaultCurrency,
    language: profile.language ?? undefined,
    timezone: profile.timezone ?? undefined,
    role: profile.role,
    roles: existingUser?.roles,
    emailVerified: profile.emailVerified,
    isActive: profile.isActive,
    lastLoginAt: profile.lastLoginAt ?? undefined,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

function detectBrowser(userAgent: string): string | null {
  if (/Edg\//i.test(userAgent)) return 'Edge';
  if (/OPR\/|Opera/i.test(userAgent)) return 'Opera';
  if (/Chrome\//i.test(userAgent)) return 'Chrome';
  if (/Firefox\//i.test(userAgent)) return 'Firefox';
  if (/Safari\//i.test(userAgent) && !/Chrome\/|Chromium\//i.test(userAgent)) {
    return 'Safari';
  }
  if (/PostmanRuntime/i.test(userAgent)) return 'Postman';
  if (/curl\//i.test(userAgent)) return 'curl';
  return null;
}

function detectOs(userAgent: string): string | null {
  if (/Windows/i.test(userAgent)) return 'Windows';
  if (/iPhone|iPad|iPod|iOS/i.test(userAgent)) return 'iOS';
  if (/Android/i.test(userAgent)) return 'Android';
  if (/Macintosh|Mac OS X/i.test(userAgent)) return 'macOS';
  if (/Linux/i.test(userAgent)) return 'Linux';
  return null;
}

export function parseUserAgentSummary(
  userAgent: string | null | undefined,
  deviceName?: string | null,
): string {
  const trimmedDevice = deviceName?.trim() || '';
  const trimmedUa = userAgent?.trim() || '';

  if (!trimmedUa) {
    return trimmedDevice || 'Unknown device';
  }

  const browser = detectBrowser(trimmedUa);
  const os = detectOs(trimmedUa);

  if (browser && os) {
    return `${browser} on ${os}`;
  }
  if (browser) {
    return browser;
  }
  if (os) {
    return os;
  }

  return trimmedDevice || trimmedUa.slice(0, 60);
}

const EXPIRING_SOON_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isSessionExpiringSoon(
  expiresAt: string,
  now: Date = new Date(),
): boolean {
  const expiresMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresMs)) {
    return false;
  }
  const diffMs = expiresMs - now.getTime();
  return diffMs > 0 && diffMs <= EXPIRING_SOON_WINDOW_MS;
}

export function mergeSelectOptionsWithCustom(
  options: readonly CuratedOption[],
  currentValue: string | null | undefined,
): CuratedOption[] {
  const trimmed = currentValue?.trim();
  if (!trimmed || options.some((option) => option.value === trimmed)) {
    return [...options];
  }
  return [...options, { value: trimmed, label: trimmed }];
}
