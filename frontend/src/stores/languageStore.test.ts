import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import {
  LANGUAGE_STORAGE_KEY,
  getLocaleForLanguage,
  normalizeLanguage,
  useLanguageStore,
} from './languageStore.ts';

function createMockDom(options?: {
  storedLanguage?: string | null;
  throwOnStorage?: boolean;
}) {
  const storageMap = new Map<string, string>();
  if (options?.storedLanguage !== undefined && options.storedLanguage !== null) {
    storageMap.set(LANGUAGE_STORAGE_KEY, options.storedLanguage);
  }

  const documentElement = {
    lang: '',
  };

  const mockStorage = {
    getItem(key: string) {
      if (options?.throwOnStorage) {
        throw new Error('Storage unavailable');
      }
      return storageMap.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (options?.throwOnStorage) {
        throw new Error('Storage unavailable');
      }
      storageMap.set(key, value);
    },
    removeItem(key: string) {
      storageMap.delete(key);
    },
  };

  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: mockStorage },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'document', {
    value: { documentElement },
    configurable: true,
    writable: true,
  });

  return { storageMap, documentElement };
}

describe('languageStore', () => {
  beforeEach(() => {
    createMockDom();
    useLanguageStore.setState({ language: 'en' });
  });

  describe('normalizeLanguage', () => {
    it('normalizes Vietnamese variants to vi', () => {
      assert.equal(normalizeLanguage('vi'), 'vi');
      assert.equal(normalizeLanguage('VI'), 'vi');
      assert.equal(normalizeLanguage('vi-VN'), 'vi');
      assert.equal(normalizeLanguage('  vi_VN  '), 'vi');
    });

    it('defaults unknown or empty values to en', () => {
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

  describe('useLanguageStore', () => {
    it('setLanguage updates state, persists to localStorage, and sets documentElement.lang', () => {
      const { storageMap, documentElement } = createMockDom();
      useLanguageStore.getState().setLanguage('vi');

      assert.equal(useLanguageStore.getState().language, 'vi');
      assert.equal(storageMap.get(LANGUAGE_STORAGE_KEY), 'vi');
      assert.equal(documentElement.lang, 'vi');
    });

    it('initLanguage reads persisted language and applies documentElement.lang', () => {
      const { documentElement } = createMockDom({ storedLanguage: 'vi-VN' });
      const resolved = useLanguageStore.getState().initLanguage();

      assert.equal(resolved, 'vi');
      assert.equal(useLanguageStore.getState().language, 'vi');
      assert.equal(documentElement.lang, 'vi');
    });

    it('handles storage errors safely without throwing', () => {
      const { documentElement } = createMockDom({ throwOnStorage: true });
      const resolved = useLanguageStore.getState().initLanguage();
      assert.equal(resolved, 'en');
      assert.equal(documentElement.lang, 'en');

      useLanguageStore.getState().setLanguage('vi');
      assert.equal(useLanguageStore.getState().language, 'vi');
      assert.equal(documentElement.lang, 'vi');
    });

    it('syncFromUser updates language when userLanguage is provided and ignores null/blank', () => {
      const { storageMap, documentElement } = createMockDom();
      useLanguageStore.getState().syncFromUser('vi');
      assert.equal(useLanguageStore.getState().language, 'vi');
      assert.equal(storageMap.get(LANGUAGE_STORAGE_KEY), 'vi');
      assert.equal(documentElement.lang, 'vi');

      useLanguageStore.getState().syncFromUser(null);
      assert.equal(useLanguageStore.getState().language, 'vi');

      useLanguageStore.getState().syncFromUser('   ');
      assert.equal(useLanguageStore.getState().language, 'vi');
    });
  });
});
