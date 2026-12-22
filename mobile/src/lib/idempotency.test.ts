import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  IDEMPOTENCY_KEY_HEADER,
  applyIdempotencyKey,
  generateIdempotencyKey,
  shouldAttachIdempotencyKey,
} from './api-client-core.ts';

describe('mobile idempotency helpers', () => {
  it('generates unique non-empty ASCII keys within 128 chars', () => {
    const key1 = generateIdempotencyKey();
    const key2 = generateIdempotencyKey();
    assert.ok(key1.length > 0 && key1.length <= 128);
    assert.match(key1, /^[\x21-\x7E]+$/);
    assert.notEqual(key1, key2);
  });

  it('attaches Idempotency-Key for regular POST API requests only', () => {
    assert.equal(shouldAttachIdempotencyKey('post', '/transactions', { amount: 50000 }), true);
    assert.equal(shouldAttachIdempotencyKey('POST', '/accounts', { name: 'Cash' }), true);
    assert.equal(shouldAttachIdempotencyKey('GET', '/transactions', undefined), false);
    assert.equal(shouldAttachIdempotencyKey('PUT', '/transactions/1', { amount: 50000 }), false);
    assert.equal(shouldAttachIdempotencyKey('DELETE', '/transactions/1', undefined), false);
    assert.equal(shouldAttachIdempotencyKey('POST', '/auth/login', { username: 'a' }), false);
    assert.equal(shouldAttachIdempotencyKey('POST', '/auth/refresh', { refreshToken: 'r' }), false);
    assert.equal(shouldAttachIdempotencyKey('POST', '/webhooks/sepay', {}), false);

    const formData = new FormData();
    assert.equal(shouldAttachIdempotencyKey('POST', '/users/me/avatar', formData), false);
  });

  it('preserves caller-supplied Idempotency-Key without overwriting', () => {
    const headers: Record<string, string> = {};
    applyIdempotencyKey('POST', '/transactions', { amount: 100 }, headers);
    const generated = headers[IDEMPOTENCY_KEY_HEADER];
    assert.ok(generated);

    applyIdempotencyKey('POST', '/transactions', { amount: 100 }, headers);
    assert.equal(headers[IDEMPOTENCY_KEY_HEADER], generated);

    const customHeaders: Record<string, string> = { 'idempotency-key': 'mobile-custom-123' };
    applyIdempotencyKey('POST', '/transactions', { amount: 100 }, customHeaders);
    assert.equal(customHeaders['idempotency-key'], 'mobile-custom-123');
    assert.equal(customHeaders[IDEMPOTENCY_KEY_HEADER], undefined);
  });
});
