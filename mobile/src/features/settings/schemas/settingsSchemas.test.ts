import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Session, User } from '../../../types/domain';
import {
  changePasswordSchema,
  CURRENCY_OPTIONS,
  findCurrentSessionId,
  isSessionExpiringSoon,
  LANGUAGE_OPTIONS,
  mergeSelectOptionsWithCustom,
  parseUserAgentSummary,
  profileSchema,
  TIMEZONE_OPTIONS,
  toChangePasswordRequest,
  toUpdateProfileRequest,
  userToProfileFormValues,
} from './settingsSchemas.ts';

describe('settingsSchemas curated options', () => {
  it('defines curated currency, language, and timezone presets', () => {
    assert.deepEqual(
      CURRENCY_OPTIONS.map((o) => o.value),
      ['VND', 'USD', 'EUR'],
    );
    assert.deepEqual(
      LANGUAGE_OPTIONS.map((o) => o.value),
      ['en', 'vi'],
    );
    assert.deepEqual(
      TIMEZONE_OPTIONS.map((o) => o.value),
      ['Asia/Ho_Chi_Minh', 'UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo'],
    );
  });

  it('merges custom values without duplicating existing options', () => {
    const withCustom = mergeSelectOptionsWithCustom(CURRENCY_OPTIONS, '  JPY  ');
    assert.equal(withCustom.length, 4);
    assert.deepEqual(withCustom[3], { value: 'JPY', label: 'JPY' });

    const existing = mergeSelectOptionsWithCustom(CURRENCY_OPTIONS, 'USD');
    assert.equal(existing.length, 3);

    const blank = mergeSelectOptionsWithCustom(CURRENCY_OPTIONS, '   ');
    assert.equal(blank.length, 3);
  });
});

describe('profileSchema & mappers', () => {
  it('accepts valid profile values and trims whitespace', () => {
    const result = profileSchema.safeParse({
      fullName: '  Nguyen Van A  ',
      phoneNumber: '  +84901234567  ',
      avatarUrl: '  https://example.com/avatar.png  ',
      defaultCurrency: '  usd ',
      language: ' vi ',
      timezone: ' Asia/Ho_Chi_Minh ',
    });

    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.fullName, 'Nguyen Van A');
      assert.equal(result.data.phoneNumber, '+84901234567');
      assert.equal(result.data.avatarUrl, 'https://example.com/avatar.png');
      assert.equal(result.data.defaultCurrency, 'usd');
      assert.equal(result.data.language, 'vi');
      assert.equal(result.data.timezone, 'Asia/Ho_Chi_Minh');
    }
  });

  it('accepts empty optional fields, http/https, and relative /api/v1/users/avatars/ URLs', () => {
    assert.equal(
      profileSchema.safeParse({
        fullName: '',
        phoneNumber: '',
        avatarUrl: '',
        defaultCurrency: 'VND',
        language: 'en',
        timezone: 'UTC',
      }).success,
      true,
    );

    assert.equal(
      profileSchema.safeParse({
        avatarUrl: 'http://localhost:8080/avatar.jpg',
      }).success,
      true,
    );

    assert.equal(
      profileSchema.safeParse({
        avatarUrl: '/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.png',
      }).success,
      true,
    );
  });

  it('rejects invalid or non-http/https avatar URLs', () => {
    assert.equal(
      profileSchema.safeParse({ avatarUrl: 'javascript:alert(1)' }).success,
      false,
    );
    assert.equal(
      profileSchema.safeParse({ avatarUrl: 'ftp://example.com/a.png' }).success,
      false,
    );
    assert.equal(
      profileSchema.safeParse({ avatarUrl: 'not-a-valid-url' }).success,
      false,
    );
  });

  it('enforces backend max lengths on profile fields', () => {
    assert.equal(
      profileSchema.safeParse({ fullName: 'a'.repeat(256) }).success,
      false,
    );
    assert.equal(
      profileSchema.safeParse({ phoneNumber: '1'.repeat(21) }).success,
      false,
    );
    assert.equal(
      profileSchema.safeParse({
        avatarUrl: `https://example.com/${'a'.repeat(490)}`,
      }).success,
      false,
    );
    assert.equal(
      profileSchema.safeParse({ defaultCurrency: 'CURRENCY123' }).success,
      false,
    );
    assert.equal(
      profileSchema.safeParse({ language: 'lang-123456' }).success,
      false,
    );
    assert.equal(
      profileSchema.safeParse({ timezone: 'x'.repeat(51) }).success,
      false,
    );
  });

  it('maps form values to UpdateProfileRequest with uppercased currency and omits avatarUrl', () => {
    const request = toUpdateProfileRequest({
      fullName: '  Minh Pham  ',
      phoneNumber: '  ',
      avatarUrl: ' https://cdn.example.com/a.png ',
      defaultCurrency: ' usd ',
      language: ' vi ',
      timezone: '',
    });

    assert.deepEqual(request, {
      fullName: 'Minh Pham',
      phoneNumber: '',
      defaultCurrency: 'USD',
      language: 'vi',
    });
  });

  it('maps User to ProfileFormValues with defaults for nullable fields', () => {
    const user: User = {
      id: 1,
      email: 'alex@example.com',
      username: 'alex',
      fullName: null,
      phoneNumber: null,
      avatarUrl: null,
      defaultCurrency: 'VND',
      language: null,
      timezone: null,
      role: 'USER',
      emailVerified: true,
      isActive: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    assert.deepEqual(userToProfileFormValues(user), {
      fullName: '',
      phoneNumber: '',
      avatarUrl: '',
      defaultCurrency: 'VND',
      language: 'en',
      timezone: 'Asia/Ho_Chi_Minh',
    });
  });
});

describe('changePasswordSchema & mapper', () => {
  it('accepts valid matching passwords within 6-128 characters without trimming', () => {
    const parsed = changePasswordSchema.safeParse({
      currentPassword: ' oldPassword1 ',
      newPassword: ' newPassword1 ',
      confirmPassword: ' newPassword1 ',
    });
    assert.equal(parsed.success, true);

    if (parsed.success) {
      assert.deepEqual(toChangePasswordRequest(parsed.data), {
        currentPassword: ' oldPassword1 ',
        newPassword: ' newPassword1 ',
        confirmPassword: ' newPassword1 ',
      });
    }
  });

  it('rejects empty, whitespace-only, too short (<6), or too long (>128) passwords', () => {
    assert.equal(
      changePasswordSchema.safeParse({
        currentPassword: '',
        newPassword: 'newPassword1',
        confirmPassword: 'newPassword1',
      }).success,
      false,
    );
    assert.equal(
      changePasswordSchema.safeParse({
        currentPassword: '      ',
        newPassword: 'newPassword1',
        confirmPassword: 'newPassword1',
      }).success,
      false,
    );
    assert.equal(
      changePasswordSchema.safeParse({
        currentPassword: 'oldPassword1',
        newPassword: '      ',
        confirmPassword: '      ',
      }).success,
      false,
    );
    assert.equal(
      changePasswordSchema.safeParse({
        currentPassword: '12345',
        newPassword: 'newPassword1',
        confirmPassword: 'newPassword1',
      }).success,
      false,
    );
    assert.equal(
      changePasswordSchema.safeParse({
        currentPassword: 'oldPassword1',
        newPassword: 'short',
        confirmPassword: 'short',
      }).success,
      false,
    );
    assert.equal(
      changePasswordSchema.safeParse({
        currentPassword: 'oldPassword1',
        newPassword: 'a'.repeat(129),
        confirmPassword: 'a'.repeat(129),
      }).success,
      false,
    );
  });

  it('rejects mismatched newPassword and confirmPassword with issue on confirmPassword', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'oldPassword1',
      newPassword: 'newPassword1',
      confirmPassword: 'differentPassword1',
    });
    assert.equal(result.success, false);
    if (!result.success) {
      const issue = result.error.issues.find((i) =>
        i.path.includes('confirmPassword'),
      );
      assert.ok(issue);
      assert.equal(issue.message, 'Passwords do not match');
    }
  });
});

describe('session helpers', () => {
  it('parses browser and OS summary from userAgent with deviceName fallback', () => {
    assert.equal(
      parseUserAgentSummary(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
        'Web Browser',
      ),
      'Chrome on Windows',
    );
    assert.equal(
      parseUserAgentSummary(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1',
        'iPhone 15',
      ),
      'Safari on iOS',
    );
    assert.equal(parseUserAgentSummary(null, 'Pixel 8 Pro'), 'Pixel 8 Pro');
    assert.equal(parseUserAgentSummary('', ''), 'Unknown device');
    assert.equal(parseUserAgentSummary('Mozilla/5.0 (Windows NT 10.0) Edg/125.0', null), 'Edge on Windows');
    assert.equal(parseUserAgentSummary('Mozilla/5.0 (Android 14; Mobile) Firefox/126.0', null), 'Firefox on Android');
    assert.equal(parseUserAgentSummary('curl/8.5.0', null), 'curl');
    assert.equal(parseUserAgentSummary('CustomAgent/1.0 '.repeat(10), null).length, 60);
  });

  it('detects sessions expiring within 24 hours', () => {
    const now = new Date('2026-06-01T12:00:00Z');
    assert.equal(isSessionExpiringSoon('2026-06-02T06:00:00Z', now), true);
    assert.equal(isSessionExpiringSoon('2026-06-02T12:00:00Z', now), true);
    assert.equal(isSessionExpiringSoon('2026-06-01T12:00:00Z', now), false);
    assert.equal(isSessionExpiringSoon('2026-06-02T12:00:00.001Z', now), false);
    assert.equal(isSessionExpiringSoon('2026-06-05T12:00:00Z', now), false);
    assert.equal(isSessionExpiringSoon('2026-06-01T11:00:00Z', now), false);
    assert.equal(isSessionExpiringSoon('bad-date', now), false);
  });

  it('identifies the most recently created matching session as current device', () => {
    const sessions: Session[] = [
      {
        id: 1,
        deviceName: 'Pixel 8',
        userAgent: null,
        ipAddress: '10.0.0.1',
        createdAt: '2026-06-01T08:00:00Z',
        expiresAt: '2026-06-08T08:00:00Z',
      },
      {
        id: 2,
        deviceName: 'iPhone 15 Pro',
        userAgent: null,
        ipAddress: '10.0.0.2',
        createdAt: '2026-06-01T09:00:00Z',
        expiresAt: '2026-06-08T09:00:00Z',
      },
      {
        id: 3,
        deviceName: '  iphone 15 pro ',
        userAgent: null,
        ipAddress: '10.0.0.3',
        createdAt: '2026-06-02T10:00:00Z',
        expiresAt: '2026-06-09T10:00:00Z',
      },
    ];

    assert.equal(findCurrentSessionId(sessions, 'iPhone 15 Pro'), 3);
    assert.equal(findCurrentSessionId(sessions, 'Unknown Phone'), null);
    assert.equal(findCurrentSessionId(sessions, '   '), null);
    assert.equal(findCurrentSessionId(sessions, null), null);
    assert.equal(findCurrentSessionId([], 'iPhone 15 Pro'), null);
  });

  it('breaks findCurrentSessionId ties by highest id (including unparseable createdAt) and skips null deviceName', () => {
    const tiedSessions: Session[] = [
      {
        id: 4,
        deviceName: null,
        userAgent: null,
        ipAddress: '10.0.0.4',
        createdAt: '2026-06-05T10:00:00Z',
        expiresAt: '2026-06-12T10:00:00Z',
      },
      {
        id: 10,
        deviceName: 'iPhone 16',
        userAgent: null,
        ipAddress: '10.0.0.10',
        createdAt: '2026-06-02T10:00:00Z',
        expiresAt: '2026-06-09T10:00:00Z',
      },
      {
        id: 15,
        deviceName: 'IPHONE 16',
        userAgent: null,
        ipAddress: '10.0.0.15',
        createdAt: '2026-06-02T10:00:00Z',
        expiresAt: '2026-06-09T10:00:00Z',
      },
    ];
    assert.equal(findCurrentSessionId(tiedSessions, 'iphone 16'), 15);

    const invalidDateSessions: Session[] = [
      { ...tiedSessions[1], id: 20, createdAt: 'invalid-date' },
      { ...tiedSessions[2], id: 25, createdAt: 'invalid-date' },
    ];
    assert.equal(findCurrentSessionId(invalidDateSessions, 'iPhone 16'), 25);
  });
});
