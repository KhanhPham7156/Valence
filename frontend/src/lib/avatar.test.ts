import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  AVATAR_ALLOWED_MIME_TYPES,
  AVATAR_MAX_BYTES,
  resolveAvatarUrl,
  validateAvatarFile,
} from './avatar.ts';

describe('avatar helpers', () => {
  describe('constants', () => {
    it('defines 2 MB max size and JPEG/PNG/WebP MIME types', () => {
      assert.equal(AVATAR_MAX_BYTES, 2 * 1024 * 1024);
      assert.deepEqual(AVATAR_ALLOWED_MIME_TYPES, [
        'image/jpeg',
        'image/png',
        'image/webp',
      ]);
    });
  });

  describe('validateAvatarFile', () => {
    it('returns null for valid JPEG, PNG, and WebP files within size limit', () => {
      assert.equal(
        validateAvatarFile({ type: 'image/jpeg', size: 1024 }),
        null,
      );
      assert.equal(
        validateAvatarFile({ type: 'image/png', size: AVATAR_MAX_BYTES }),
        null,
      );
      assert.equal(
        validateAvatarFile({ type: 'image/webp', size: 512_000 }),
        null,
      );
    });

    it('returns invalidType for unsupported MIME types', () => {
      assert.equal(
        validateAvatarFile({ type: 'image/gif', size: 1024 }),
        'invalidType',
      );
      assert.equal(
        validateAvatarFile({ type: 'image/svg+xml', size: 1024 }),
        'invalidType',
      );
      assert.equal(
        validateAvatarFile({ type: 'application/pdf', size: 1024 }),
        'invalidType',
      );
      assert.equal(
        validateAvatarFile({ type: '', size: 1024 }),
        'invalidType',
      );
    });

    it('returns tooLarge when file size exceeds 2 MB', () => {
      assert.equal(
        validateAvatarFile({
          type: 'image/png',
          size: AVATAR_MAX_BYTES + 1,
        }),
        'tooLarge',
      );
    });
  });

  describe('resolveAvatarUrl', () => {
    it('returns null for null, undefined, or blank strings', () => {
      assert.equal(resolveAvatarUrl(null), null);
      assert.equal(resolveAvatarUrl(undefined), null);
      assert.equal(resolveAvatarUrl(''), null);
      assert.equal(resolveAvatarUrl('   '), null);
    });

    it('returns http:// and https:// URLs as-is', () => {
      assert.equal(
        resolveAvatarUrl('https://cdn.example.com/avatar.png'),
        'https://cdn.example.com/avatar.png',
      );
      assert.equal(
        resolveAvatarUrl('  http://localhost:8080/avatar.jpg  '),
        'http://localhost:8080/avatar.jpg',
      );
    });

    it('resolves /api/v1/ paths against an absolute apiBaseUrl origin', () => {
      assert.equal(
        resolveAvatarUrl(
          '/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.png',
          'https://api.example.com/api/v1',
        ),
        'https://api.example.com/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.png',
      );
    });

    it('returns /api/v1/ paths directly when apiBaseUrl is relative or omitted', () => {
      assert.equal(
        resolveAvatarUrl(
          '/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.jpg',
          '/api/v1',
        ),
        '/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.jpg',
      );
      assert.equal(
        resolveAvatarUrl(
          '/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.webp',
        ),
        '/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.webp',
      );
    });

    it('returns null for unsupported protocols or arbitrary relative paths', () => {
      assert.equal(resolveAvatarUrl('javascript:alert(1)'), null);
      assert.equal(resolveAvatarUrl('data:image/png;base64,abc'), null);
      assert.equal(resolveAvatarUrl('/other/path/avatar.png'), null);
      assert.equal(resolveAvatarUrl('avatar.png'), null);
    });
  });
});
