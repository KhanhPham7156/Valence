import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  AVATAR_ALLOWED_MIME_TYPES,
  AVATAR_MAX_BYTES,
  inferMimeTypeFromUri,
  resolveAvatarUrl,
  validateAvatarAsset,
} from './avatar.ts';

describe('avatar helpers', () => {
  it('exposes 2 MB max size and allowed MIME types', () => {
    assert.equal(AVATAR_MAX_BYTES, 2 * 1024 * 1024);
    assert.deepEqual(AVATAR_ALLOWED_MIME_TYPES, [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);
  });

  describe('inferMimeTypeFromUri', () => {
    it('infers jpeg, png, and webp from file extensions including query strings', () => {
      assert.equal(inferMimeTypeFromUri('file:///tmp/photo.jpg'), 'image/jpeg');
      assert.equal(inferMimeTypeFromUri('file:///tmp/photo.JPEG?v=1'), 'image/jpeg');
      assert.equal(inferMimeTypeFromUri('file:///tmp/avatar.png'), 'image/png');
      assert.equal(inferMimeTypeFromUri('file:///tmp/pic.webp#hash'), 'image/webp');
    });

    it('returns null for unsupported or missing extensions', () => {
      assert.equal(inferMimeTypeFromUri('file:///tmp/doc.pdf'), null);
      assert.equal(inferMimeTypeFromUri('file:///tmp/anim.gif'), null);
      assert.equal(inferMimeTypeFromUri('file:///tmp/noext'), null);
      assert.equal(inferMimeTypeFromUri(''), null);
    });
  });

  describe('validateAvatarAsset', () => {
    it('returns null for valid assets using explicit mimeType or inferred from uri', () => {
      assert.equal(
        validateAvatarAsset({
          mimeType: 'image/jpeg',
          fileSize: 500_000,
          uri: 'file:///tmp/a.jpg',
        }),
        null,
      );
      assert.equal(
        validateAvatarAsset({
          mimeType: 'image/png',
          fileSize: AVATAR_MAX_BYTES,
          uri: 'file:///tmp/a.png',
        }),
        null,
      );
      assert.equal(
        validateAvatarAsset({
          mimeType: null,
          fileSize: 1024,
          uri: 'file:///tmp/photo.webp',
        }),
        null,
      );
      assert.equal(
        validateAvatarAsset({
          mimeType: 'image/webp',
          fileSize: null,
          uri: 'file:///tmp/photo.webp',
        }),
        null,
      );
    });

    it('returns invalidType for unsupported or unknown MIME types', () => {
      assert.equal(
        validateAvatarAsset({
          mimeType: 'image/gif',
          fileSize: 1024,
          uri: 'file:///tmp/a.gif',
        }),
        'invalidType',
      );
      assert.equal(
        validateAvatarAsset({
          mimeType: 'application/pdf',
          fileSize: 1024,
          uri: 'file:///tmp/a.pdf',
        }),
        'invalidType',
      );
      assert.equal(
        validateAvatarAsset({
          mimeType: null,
          fileSize: 1024,
          uri: 'file:///tmp/unknown',
        }),
        'invalidType',
      );
    });

    it('returns tooLarge when fileSize exceeds AVATAR_MAX_BYTES', () => {
      assert.equal(
        validateAvatarAsset({
          mimeType: 'image/jpeg',
          fileSize: AVATAR_MAX_BYTES + 1,
          uri: 'file:///tmp/big.jpg',
        }),
        'tooLarge',
      );
    });
  });

  describe('resolveAvatarUrl', () => {
    it('returns null for blank or nullish avatarUrl', () => {
      assert.equal(resolveAvatarUrl(null, 'http://localhost:8080/api/v1'), null);
      assert.equal(resolveAvatarUrl(undefined, 'http://localhost:8080/api/v1'), null);
      assert.equal(resolveAvatarUrl('   ', 'http://localhost:8080/api/v1'), null);
    });

    it('preserves absolute http and https URLs as-is', () => {
      assert.equal(
        resolveAvatarUrl('https://cdn.example.com/u/1.png', 'http://localhost:8080/api/v1'),
        'https://cdn.example.com/u/1.png',
      );
      assert.equal(
        resolveAvatarUrl('  http://example.com/a.jpg  ', 'https://api.valence.app/api/v1'),
        'http://example.com/a.jpg',
      );
    });

    it('resolves relative /api/v1/ avatar URLs against apiBaseUrl origin', () => {
      assert.equal(
        resolveAvatarUrl(
          '/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.png',
          'http://192.168.1.5:8080/api/v1',
        ),
        'http://192.168.1.5:8080/api/v1/users/avatars/550e8400-e29b-41d4-a716-446655440000.png',
      );
      assert.equal(
        resolveAvatarUrl(
          '/api/v1/users/avatars/abc.jpg',
          'https://api.valence.app/api/v1/',
        ),
        'https://api.valence.app/api/v1/users/avatars/abc.jpg',
      );
    });

    it('returns null for unrecognized relative or unsafe schemes', () => {
      assert.equal(resolveAvatarUrl('javascript:alert(1)', 'http://localhost:8080/api/v1'), null);
      assert.equal(resolveAvatarUrl('/other/path.png', 'http://localhost:8080/api/v1'), null);
      assert.equal(resolveAvatarUrl('ftp://example.com/a.png', 'http://localhost:8080/api/v1'), null);
    });
  });
});
