import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { en } from './locales/en.ts';
import { vi } from './locales/vi.ts';
import { translate } from './translate.ts';

describe('i18n', () => {
  it('maintains 100% key parity between en and vi dictionaries', () => {
    const enKeys = Object.keys(en).sort();
    const viKeys = Object.keys(vi).sort();
    assert.deepEqual(viKeys, enKeys);
  });

  it('has non-empty string values for all en and vi keys', () => {
    for (const [key, value] of Object.entries(en)) {
      assert.equal(typeof value, 'string', `en.${key} must be a string`);
      assert.ok(value.trim().length > 0, `en.${key} must not be empty`);
    }
    for (const [key, value] of Object.entries(vi)) {
      assert.equal(typeof value, 'string', `vi.${key} must be a string`);
      assert.ok(value.trim().length > 0, `vi.${key} must not be empty`);
    }
  });

  it('translates keys in English and Vietnamese', () => {
    assert.equal(translate('en', 'nav.dashboard'), en['nav.dashboard']);
    assert.equal(translate('vi', 'nav.dashboard'), vi['nav.dashboard']);
    assert.notEqual(translate('en', 'nav.dashboard'), translate('vi', 'nav.dashboard'));
  });

  it('interpolates {{param}} placeholders', () => {
    assert.equal(
      translate('en', 'common.showingRange', { start: 1, end: 20, total: 50 }),
      'Showing 1–20 of 50',
    );
    assert.equal(
      translate('vi', 'common.showingRange', { start: 1, end: 20, total: 50 }),
      'Hiển thị 1–20 trên 50',
    );
  });

  it('leaves unmatched placeholders intact when param is omitted', () => {
    assert.equal(
      translate('en', 'common.showingRange', { start: 1 }),
      'Showing 1–{{end}} of {{total}}',
    );
  });
});
