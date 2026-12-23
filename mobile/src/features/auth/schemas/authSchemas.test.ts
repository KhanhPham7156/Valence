import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  toRegisterRequest,
  verifyEmailSchema,
} from './authSchemas.ts';

describe('authSchemas', () => {
  describe('loginSchema', () => {
    it('accepts valid username or email and password and trims identifier', () => {
      const result = loginSchema.safeParse({
        usernameOrEmail: '  khanh@valence.dev  ',
        password: 'secret123',
      });

      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.usernameOrEmail, 'khanh@valence.dev');
        assert.equal(result.data.password, 'secret123');
      }
    });

    it('rejects blank usernameOrEmail or password', () => {
      const result = loginSchema.safeParse({
        usernameOrEmail: '   ',
        password: '',
      });

      assert.equal(result.success, false);
    });
  });

  describe('registerSchema', () => {
    it('accepts valid registration input and strips confirmPassword in toRegisterRequest', () => {
      const parsed = registerSchema.parse({
        fullName: '  Khanh Pham  ',
        username: '  khanhpham ',
        email: ' khanh@valence.dev ',
        password: 'password123',
        confirmPassword: 'password123',
      });

      const payload = toRegisterRequest(parsed);
      assert.deepEqual(payload, {
        username: 'khanhpham',
        email: 'khanh@valence.dev',
        password: 'password123',
        fullName: 'Khanh Pham',
      });
    });

    it('omits blank fullName in toRegisterRequest', () => {
      const parsed = registerSchema.parse({
        fullName: '   ',
        username: 'khanhpham',
        email: 'khanh@valence.dev',
        password: 'password123',
        confirmPassword: 'password123',
      });

      const payload = toRegisterRequest(parsed);
      assert.deepEqual(payload, {
        username: 'khanhpham',
        email: 'khanh@valence.dev',
        password: 'password123',
      });
    });

    it('rejects short username, invalid email, short password, and mismatched confirmPassword', () => {
      const result = registerSchema.safeParse({
        fullName: '',
        username: 'ab',
        email: 'not-an-email',
        password: '123',
        confirmPassword: '456',
      });

      assert.equal(result.success, false);
      if (!result.success) {
        const paths = result.error.issues.map((issue) => issue.path.join('.'));
        assert.ok(paths.includes('username'));
        assert.ok(paths.includes('email'));
        assert.ok(paths.includes('password'));
        assert.ok(paths.includes('confirmPassword'));
      }
    });
  });

  describe('forgotPasswordSchema', () => {
    it('accepts and trims valid email', () => {
      const result = forgotPasswordSchema.safeParse({
        email: '  khanh@valence.dev  ',
      });
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.email, 'khanh@valence.dev');
      }
    });

    it('rejects empty or invalid email', () => {
      assert.equal(forgotPasswordSchema.safeParse({ email: '   ' }).success, false);
      assert.equal(
        forgotPasswordSchema.safeParse({ email: 'not-an-email' }).success,
        false,
      );
    });
  });

  describe('resendVerificationSchema', () => {
    it('accepts and trims valid email', () => {
      const result = resendVerificationSchema.safeParse({
        email: '  user@example.com ',
      });
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.email, 'user@example.com');
      }
    });

    it('rejects invalid email', () => {
      assert.equal(
        resendVerificationSchema.safeParse({ email: 'bad' }).success,
        false,
      );
    });
  });

  describe('verifyEmailSchema', () => {
    it('accepts and trims non-empty token', () => {
      const result = verifyEmailSchema.safeParse({ token: '  abc-123  ' });
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.token, 'abc-123');
      }
    });

    it('rejects blank token', () => {
      assert.equal(verifyEmailSchema.safeParse({ token: '   ' }).success, false);
    });
  });

  describe('resetPasswordSchema', () => {
    it('accepts valid token and matching passwords within 6-100 chars', () => {
      const result = resetPasswordSchema.safeParse({
        token: '  reset-token-123  ',
        newPassword: 'password123',
        confirmPassword: 'password123',
      });
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.token, 'reset-token-123');
        assert.equal(result.data.newPassword, 'password123');
        assert.equal(result.data.confirmPassword, 'password123');
      }
    });

    it('rejects blank token, short password, >100 char password, and mismatched confirmPassword', () => {
      const shortResult = resetPasswordSchema.safeParse({
        token: '   ',
        newPassword: '123',
        confirmPassword: '456',
      });
      assert.equal(shortResult.success, false);
      if (!shortResult.success) {
        const paths = shortResult.error.issues.map((issue) => issue.path.join('.'));
        assert.ok(paths.includes('token'));
        assert.ok(paths.includes('newPassword'));
        assert.ok(paths.includes('confirmPassword'));
      }

      const tooLong = 'a'.repeat(101);
      const longResult = resetPasswordSchema.safeParse({
        token: 'valid-token',
        newPassword: tooLong,
        confirmPassword: tooLong,
      });
      assert.equal(longResult.success, false);
      if (!longResult.success) {
        const paths = longResult.error.issues.map((issue) => issue.path.join('.'));
        assert.ok(paths.includes('newPassword'));
      }
    });
  });
});
