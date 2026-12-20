import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { en } from './locales/en.ts';
import { vi } from './locales/vi.ts';
import { translateWithDictionaries } from './translateCore.ts';

const DICTIONARIES = { en, vi };

describe('mobile i18n', () => {
  it('enforces 100% key parity between en and vi dictionaries with non-empty values', () => {
    const enKeys = Object.keys(en).sort();
    const viKeys = Object.keys(vi).sort();

    assert.deepEqual(viKeys, enKeys);

    for (const key of enKeys as (keyof typeof en)[]) {
      assert.ok(en[key].trim().length > 0, `Empty en value for key: ${key}`);
      assert.ok(vi[key].trim().length > 0, `Empty vi value for key: ${key}`);
    }
  });

  it('translates keys in en and vi', () => {
    assert.equal(
      translateWithDictionaries(DICTIONARIES, 'en', 'tabs.overview'),
      en['tabs.overview'],
    );
    assert.equal(
      translateWithDictionaries(DICTIONARIES, 'vi', 'tabs.overview'),
      vi['tabs.overview'],
    );
    assert.notEqual(
      translateWithDictionaries(DICTIONARIES, 'en', 'tabs.overview'),
      translateWithDictionaries(DICTIONARIES, 'vi', 'tabs.overview'),
    );
  });

  it('interpolates {{param}} placeholders safely', () => {
    const resultEn = translateWithDictionaries(
      DICTIONARIES,
      'en',
      'settings.profile.avatarUploadHint',
      { maxMb: 2 },
    );
    const resultVi = translateWithDictionaries(
      DICTIONARIES,
      'vi',
      'settings.profile.avatarUploadHint',
      { maxMb: 2 },
    );
    assert.ok(resultEn.includes('2'));
    assert.ok(resultVi.includes('2'));
    assert.ok(!resultEn.includes('{{maxMb}}'));
    assert.ok(!resultVi.includes('{{maxMb}}'));
  });

  it('falls back to en when target dictionary lacks a key', () => {
    const partialVi = { ...vi, 'common.save': undefined as unknown as string };
    const result = translateWithDictionaries(
      { en, vi: partialVi },
      'vi',
      'common.save',
    );
    assert.equal(result, en['common.save']);
  });
});
