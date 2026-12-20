import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { AuthUser } from '../../../stores/authStore.ts';
import type { UserProfile } from '../../../types/domain.ts';
import {
  changePasswordSchema,
  isSessionExpiringSoon,
  mergeSelectOptionsWithCustom,
  parseUserAgentSummary,
  profileSchema,
  toAuthUser,
} from './settingsSchemas.ts';

describe('profileSchema', () => {
  it('accepts valid profile values and trims whitespace', () => {
    const result = profileSchema.safeParse({
      fullName: '  Nguyen Van A  ',
      phoneNumber: '  +84901234567  ',
      avatarUrl: '  https://example.com/avatar.png  ',
      defaultCurrency: 'VND',
      language: 'vi',
      timezone: 'Asia/Ho_Chi_Minh',
    });

    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.fullName, 'Nguyen Van A');
      assert.equal(result.data.phoneNumber, '+84901234567');
      assert.equal(result.data.avatarUrl, 'https://example.com/avatar.png');
    }
  });

  it('accepts empty optional fields', () => {
    const result = profileSchema.safeParse({
      fullName: '',
      phoneNumber: '',
      avatarUrl: '',
      defaultCurrency: 'USD',
      language: 'en',
      timezone: 'UTC',
    });

    assert.equal(result.success, true);
  });

  it('rejects non-http/https avatar URLs', () => {
    const badProtocol = profileSchema.safeParse({
      avatarUrl: 'javascript:alert(1)',
    });
    assert.equal(badProtocol.success, false);

    const malformed = profileSchema.safeParse({
      avatarUrl: 'not-a-valid-url',
    });
    assert.equal(malformed.success, false);
  });

  it('accepts http:// and relative /api/v1/users/avatars/ avatar URLs', () => {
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
});

describe('changePasswordSchema', () => {
  it('accepts matching passwords within 6-128 characters', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'oldPassword1',
      newPassword: 'newPassword1',
      confirmPassword: 'newPassword1',
    });
    assert.equal(result.success, true);
  });

  it('rejects passwords shorter than 6 characters or longer than 128 characters', () => {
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

  it('rejects mismatched newPassword and confirmPassword', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'oldPassword1',
      newPassword: 'newPassword1',
      confirmPassword: 'differentPassword1',
    });
    assert.equal(result.success, false);
    if (!result.success) {
      const confirmError = result.error.issues.find((issue) =>
        issue.path.includes('confirmPassword'),
      );
      assert.ok(confirmError);
    }
  });
});

describe('toAuthUser', () => {
  it('converts nullable UserProfile fields to undefined and preserves existingUser roles', () => {
    const profile: UserProfile = {
      id: 42,
      email: 'alex@example.com',
      username: 'alex',
      fullName: null,
      phoneNumber: null,
      avatarUrl: null,
      defaultCurrency: 'USD',
      language: null,
      timezone: null,
      role: 'ROLE_USER',
      emailVerified: true,
      isActive: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00',
      updatedAt: '2026-01-02T00:00:00',
    };

    const existing: AuthUser = {
      id: 42,
      email: 'alex@example.com',
      roles: ['ROLE_USER', 'ROLE_ADMIN'],
    };

    const normalized = toAuthUser(profile, existing);

    assert.equal(normalized.id, 42);
    assert.equal(normalized.username, 'alex');
    assert.equal(normalized.fullName, undefined);
    assert.equal(normalized.phoneNumber, undefined);
    assert.equal(normalized.avatarUrl, undefined);
    assert.equal(normalized.language, undefined);
    assert.equal(normalized.timezone, undefined);
    assert.equal(normalized.lastLoginAt, undefined);
    assert.equal(normalized.defaultCurrency, 'USD');
    assert.equal(normalized.currency, 'USD');
    assert.deepEqual(normalized.roles, ['ROLE_USER', 'ROLE_ADMIN']);
  });

  it('keeps non-null optional profile fields intact', () => {
    const profile: UserProfile = {
      id: 7,
      email: 'minh@example.com',
      username: 'minh',
      fullName: 'Minh Pham',
      phoneNumber: '+84909998888',
      avatarUrl: 'https://cdn.example.com/minh.png',
      defaultCurrency: 'VND',
      language: 'vi',
      timezone: 'Asia/Ho_Chi_Minh',
      role: 'ROLE_ADMIN',
      emailVerified: false,
      isActive: true,
      lastLoginAt: '2026-05-01T08:30:00',
      createdAt: '2026-01-01T00:00:00',
      updatedAt: '2026-05-01T09:00:00',
    };

    const normalized = toAuthUser(profile);

    assert.equal(normalized.fullName, 'Minh Pham');
    assert.equal(normalized.phoneNumber, '+84909998888');
    assert.equal(normalized.avatarUrl, 'https://cdn.example.com/minh.png');
    assert.equal(normalized.language, 'vi');
    assert.equal(normalized.timezone, 'Asia/Ho_Chi_Minh');
    assert.equal(normalized.lastLoginAt, '2026-05-01T08:30:00');
    assert.equal(normalized.roles, undefined);
  });
});

describe('parseUserAgentSummary', () => {
  it('extracts deterministic browser and OS summary', () => {
    assert.equal(
      parseUserAgentSummary(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Web Browser',
      ),
      'Chrome on Windows',
    );
    assert.equal(
      parseUserAgentSummary(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0',
        'Web Browser',
      ),
      'Edge on Windows',
    );
    assert.equal(
      parseUserAgentSummary(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
        'Mac',
      ),
      'Safari on macOS',
    );
    assert.equal(
      parseUserAgentSummary(
        'Mozilla/5.0 (X11; Linux x86_64; rv:126.0) Gecko/20100101 Firefox/126.0',
        'Linux',
      ),
      'Firefox on Linux',
    );
  });

  it('falls back to deviceName when userAgent is empty or unrecognized', () => {
    assert.equal(parseUserAgentSummary(null, 'iPhone 15 Pro'), 'iPhone 15 Pro');
    assert.equal(parseUserAgentSummary('   ', 'Work Laptop'), 'Work Laptop');
    assert.equal(parseUserAgentSummary('', ''), 'Unknown device');
  });
});

describe('isSessionExpiringSoon', () => {
  it('returns true when session expires within 24 hours', () => {
    const now = new Date('2026-06-01T12:00:00Z');
    assert.equal(isSessionExpiringSoon('2026-06-02T06:00:00Z', now), true);
  });

  it('returns false when session expires after more than 24 hours or is already expired', () => {
    const now = new Date('2026-06-01T12:00:00Z');
    assert.equal(isSessionExpiringSoon('2026-06-05T12:00:00Z', now), false);
    assert.equal(isSessionExpiringSoon('2026-06-01T10:00:00Z', now), false);
    assert.equal(isSessionExpiringSoon('invalid-date', now), false);
  });
});

describe('mergeSelectOptionsWithCustom', () => {
  it('preserves a custom value not in curated options', () => {
    const options = mergeSelectOptionsWithCustom(
      [
        { value: 'VND', label: 'VND' },
        { value: 'USD', label: 'USD' },
      ],
      'JPY',
    );
    assert.equal(options.length, 3);
    assert.deepEqual(options[2], { value: 'JPY', label: 'JPY' });
  });

  it('does not duplicate an already present option', () => {
    const options = mergeSelectOptionsWithCustom(
      [
        { value: 'VND', label: 'VND' },
        { value: 'USD', label: 'USD' },
      ],
      'USD',
    );
    assert.equal(options.length, 2);
  });
});
