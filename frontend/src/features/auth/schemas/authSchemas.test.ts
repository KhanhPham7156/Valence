import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  extractApiErrorMessage,
  forgotPasswordSchema,
  getSafeRedirectPath,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './authSchemas.ts';

describe('loginSchema', () => {
  it('accepts valid email or username with password and trims identifier', () => {
    const emailResult = loginSchema.safeParse({
      usernameOrEmail: '  alice@example.com  ',
      password: 'secret',
    });
    assert.equal(emailResult.success, true);
    if (emailResult.success) {
      assert.equal(emailResult.data.usernameOrEmail, 'alice@example.com');
    }

    const userResult = loginSchema.safeParse({
      usernameOrEmail: 'alice_01',
      password: 'secret',
    });
    assert.equal(userResult.success, true);
  });

  it('rejects blank usernameOrEmail or password', () => {
    const missingId = loginSchema.safeParse({
      usernameOrEmail: '   ',
      password: 'secret',
    });
    assert.equal(missingId.success, false);

    const missingPw = loginSchema.safeParse({
      usernameOrEmail: 'alice',
      password: '',
    });
    assert.equal(missingPw.success, false);
  });
});

describe('registerSchema', () => {
  it('accepts valid registration data and trims fields', () => {
    const result = registerSchema.safeParse({
      fullName: '  Alice Nguyen  ',
      username: '  alice01  ',
      email: '  alice@example.com  ',
      password: 'password123',
      confirmPassword: 'password123',
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.fullName, 'Alice Nguyen');
      assert.equal(result.data.username, 'alice01');
      assert.equal(result.data.email, 'alice@example.com');
    }
  });

  it('rejects short username, invalid email, short password, and mismatched confirmation', () => {
    const shortUsername = registerSchema.safeParse({
      username: 'ab',
      email: 'alice@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    });
    assert.equal(shortUsername.success, false);

    const badEmail = registerSchema.safeParse({
      username: 'alice01',
      email: 'not-an-email',
      password: 'password123',
      confirmPassword: 'password123',
    });
    assert.equal(badEmail.success, false);

    const shortPassword = registerSchema.safeParse({
      username: 'alice01',
      email: 'alice@example.com',
      password: '12345',
      confirmPassword: '12345',
    });
    assert.equal(shortPassword.success, false);

    const mismatch = registerSchema.safeParse({
      username: 'alice01',
      email: 'alice@example.com',
      password: 'password123',
      confirmPassword: 'password999',
    });
    assert.equal(mismatch.success, false);
    if (!mismatch.success) {
      const paths = mismatch.error.issues.map((issue) => issue.path.join('.'));
      assert.ok(paths.includes('confirmPassword'));
    }
  });
});

describe('extractApiErrorMessage', () => {
  it('extracts backend GlobalExceptionHandler message from Axios-shaped error', () => {
    const axiosLikeError = {
      response: {
        data: {
          status: 401,
          error: 'Unauthorized',
          message: 'Invalid username or password',
        },
      },
    };
    assert.equal(
      extractApiErrorMessage(axiosLikeError, 'Fallback error'),
      'Invalid username or password',
    );
  });

  it('falls back cleanly when response payload has no message', () => {
    assert.equal(extractApiErrorMessage(new Error('Network Error'), 'Fallback'), 'Fallback');
    assert.equal(extractApiErrorMessage(null, 'Fallback'), 'Fallback');
    assert.equal(
      extractApiErrorMessage({ response: { data: { message: '   ' } } }, 'Fallback'),
      'Fallback',
    );
  });
});

describe('getSafeRedirectPath', () => {
  it('returns internal paths starting with single slash', () => {
    assert.equal(getSafeRedirectPath('/transactions'), '/transactions');
    assert.equal(getSafeRedirectPath('/budgets?period=MONTHLY'), '/budgets?period=MONTHLY');
  });

  it('rejects external URLs, protocol-relative URLs, and auth routes', () => {
    assert.equal(getSafeRedirectPath('https://evil.example'), '/');
    assert.equal(getSafeRedirectPath('//evil.example'), '/');
    assert.equal(getSafeRedirectPath('/login'), '/');
    assert.equal(getSafeRedirectPath('/register'), '/');
    assert.equal(getSafeRedirectPath('/forgot-password'), '/');
    assert.equal(getSafeRedirectPath('/reset-password'), '/');
    assert.equal(getSafeRedirectPath('/verify-email'), '/');
    assert.equal(getSafeRedirectPath(undefined), '/');
  });
});

describe('forgotPasswordSchema & resendVerificationSchema', () => {
  it('accepts valid email and trims whitespace', () => {
    const res1 = forgotPasswordSchema.safeParse({ email: '  alice@example.com  ' });
    assert.equal(res1.success, true);
    if (res1.success) {
      assert.equal(res1.data.email, 'alice@example.com');
    }

    const res2 = resendVerificationSchema.safeParse({ email: 'bob@example.com' });
    assert.equal(res2.success, true);
  });

  it('rejects blank or invalid email', () => {
    assert.equal(forgotPasswordSchema.safeParse({ email: '' }).success, false);
    assert.equal(forgotPasswordSchema.safeParse({ email: 'not-an-email' }).success, false);
    assert.equal(resendVerificationSchema.safeParse({ email: 'bad' }).success, false);
  });
});

describe('verifyEmailSchema', () => {
  it('accepts non-empty token and trims whitespace', () => {
    const res = verifyEmailSchema.safeParse({ token: '  abc123token  ' });
    assert.equal(res.success, true);
    if (res.success) {
      assert.equal(res.data.token, 'abc123token');
    }
  });

  it('rejects blank token', () => {
    assert.equal(verifyEmailSchema.safeParse({ token: '   ' }).success, false);
  });
});

describe('resetPasswordSchema', () => {
  it('accepts valid token and matching password', () => {
    const res = resetPasswordSchema.safeParse({
      token: '  reset-token  ',
      newPassword: 'newPassword123',
      confirmPassword: 'newPassword123',
    });
    assert.equal(res.success, true);
    if (res.success) {
      assert.equal(res.data.token, 'reset-token');
    }
  });

  it('rejects blank token, short password, and mismatched confirmation', () => {
    assert.equal(
      resetPasswordSchema.safeParse({
        token: '',
        newPassword: 'password123',
        confirmPassword: 'password123',
      }).success,
      false,
    );
    assert.equal(
      resetPasswordSchema.safeParse({
        token: 'tok',
        newPassword: '12345',
        confirmPassword: '12345',
      }).success,
      false,
    );
    const mismatch = resetPasswordSchema.safeParse({
      token: 'tok',
      newPassword: 'password123',
      confirmPassword: 'password999',
    });
    assert.equal(mismatch.success, false);
    if (!mismatch.success) {
      assert.ok(mismatch.error.issues.some((i) => i.path.join('.') === 'confirmPassword'));
    }
  });
});
