import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  LANGUAGE_STORAGE_KEY,
  createLanguageStore,
  getLocaleForLanguage,
  normalizeLanguage,
  type LanguageStorageAdapter,
} from './languageStoreCore.ts';

function createMemoryStorage(options?: {
  initial?: Record<string, string>;
  throwOnGet?: boolean;
  throwOnSet?: boolean;
}): { adapter: LanguageStorageAdapter; data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(options?.initial ?? {}));

  const adapter: LanguageStorageAdapter = {
    async getItem(key: string) {
      if (options?.throwOnGet) {
        throw new Error('Storage read failed');
      }
      return data.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      if (options?.throwOnSet) {
        throw new Error('Storage write failed');
      }
      data.set(key, value);
    },
  };

  return { adapter, data };
}

describe('languageStoreCore', () => {
  describe('normalizeLanguage', () => {
    it('normalizes Vietnamese variants to vi', () => {
      assert.equal(normalizeLanguage('vi'), 'vi');
      assert.equal(normalizeLanguage('VI'), 'vi');
      assert.equal(normalizeLanguage('vi-VN'), 'vi');
      assert.equal(normalizeLanguage('  vi_VN  '), 'vi');
    });

    it('falls back to en for English, empty, or unknown values', () => {
      assert.equal(normalizeLanguage('en'), 'en');
      assert.equal(normalizeLanguage('en-US'), 'en');
      assert.equal(normalizeLanguage('fr'), 'en');
      assert.equal(normalizeLanguage(''), 'en');
      assert.equal(normalizeLanguage(null), 'en');
      assert.equal(normalizeLanguage(undefined), 'en');
    });
  });

  describe('getLocaleForLanguage', () => {
    it('maps vi to vi-VN and en to en-US', () => {
      assert.equal(getLocaleForLanguage('vi'), 'vi-VN');
      assert.equal(getLocaleForLanguage('en'), 'en-US');
    });
  });

  describe('createLanguageStore', () => {
    it('starts with en language and hydrated=false', () => {
      const { adapter } = createMemoryStorage();
      const store = createLanguageStore(adapter);

      assert.equal(store.getState().language, 'en');
      assert.equal(store.getState().hydrated, false);
    });

    it('hydrate loads valid persisted language and sets hydrated=true', async () => {
      const { adapter } = createMemoryStorage({
        initial: { [LANGUAGE_STORAGE_KEY]: 'vi' },
      });
      const store = createLanguageStore(adapter);

      const loaded = await store.getState().hydrate();

      assert.equal(loaded, 'vi');
      assert.equal(store.getState().language, 'vi');
      assert.equal(store.getState().hydrated, true);
    });

    it('hydrate falls back to en on missing, invalid, or erroring storage', async () => {
      const { adapter: badAdapter } = createMemoryStorage({
        initial: { [LANGUAGE_STORAGE_KEY]: 'jp' },
      });
      const store1 = createLanguageStore(badAdapter);
      assert.equal(await store1.getState().hydrate(), 'en');
      assert.equal(store1.getState().hydrated, true);

      const { adapter: errAdapter } = createMemoryStorage({ throwOnGet: true });
      const store2 = createLanguageStore(errAdapter);
      assert.equal(await store2.getState().hydrate(), 'en');
      assert.equal(store2.getState().hydrated, true);
    });

    it('setLanguage updates state and persists to AsyncStorage key', async () => {
      const { adapter, data } = createMemoryStorage();
      const store = createLanguageStore(adapter);

      await store.getState().setLanguage('vi');
      assert.equal(store.getState().language, 'vi');
      assert.equal(data.get(LANGUAGE_STORAGE_KEY), 'vi');

      await store.getState().setLanguage('en');
      assert.equal(store.getState().language, 'en');
      assert.equal(data.get(LANGUAGE_STORAGE_KEY), 'en');
    });

    it('setLanguage still updates in-memory state when storage write fails', async () => {
      const { adapter } = createMemoryStorage({ throwOnSet: true });
      const store = createLanguageStore(adapter);

      await store.getState().setLanguage('vi');
      assert.equal(store.getState().language, 'vi');
    });

    it('syncFromUser updates and persists when userLanguage is provided and ignores empty', async () => {
      const { adapter, data } = createMemoryStorage();
      const store = createLanguageStore(adapter);

      await store.getState().syncFromUser('vi-VN');
      assert.equal(store.getState().language, 'vi');
      assert.equal(data.get(LANGUAGE_STORAGE_KEY), 'vi');

      await store.getState().syncFromUser(null);
      assert.equal(store.getState().language, 'vi');

      await store.getState().syncFromUser('   ');
      assert.equal(store.getState().language, 'vi');

      await store.getState().syncFromUser('en');
      assert.equal(store.getState().language, 'en');
      assert.equal(data.get(LANGUAGE_STORAGE_KEY), 'en');
    });
  });
});
