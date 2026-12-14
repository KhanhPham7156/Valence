import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  loginSchema,
  registerSchema,
  toRegisterRequest,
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
});
