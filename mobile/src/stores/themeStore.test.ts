import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  THEME_STORAGE_KEY,
  createThemeStore,
  isValidThemePreference,
  resolveTheme,
  type ThemeStorageAdapter,
} from './themeStoreCore.ts';

function createMemoryStorage(options?: {
  initial?: Record<string, string>;
  throwOnGet?: boolean;
  throwOnSet?: boolean;
}): { adapter: ThemeStorageAdapter; data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(options?.initial ?? {}));

  const adapter: ThemeStorageAdapter = {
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

describe('themeStoreCore', () => {
  describe('isValidThemePreference', () => {
    it('accepts light, dark, and system', () => {
      assert.equal(isValidThemePreference('light'), true);
      assert.equal(isValidThemePreference('dark'), true);
      assert.equal(isValidThemePreference('system'), true);
    });

    it('rejects invalid values', () => {
      assert.equal(isValidThemePreference('sepia'), false);
      assert.equal(isValidThemePreference(''), false);
      assert.equal(isValidThemePreference(null), false);
      assert.equal(isValidThemePreference(undefined), false);
      assert.equal(isValidThemePreference(123), false);
    });
  });

  describe('resolveTheme', () => {
    it('returns explicit light or dark regardless of system scheme', () => {
      assert.equal(resolveTheme('light', 'dark'), 'light');
      assert.equal(resolveTheme('dark', 'light'), 'dark');
    });

    it('follows system scheme when preference is system', () => {
      assert.equal(resolveTheme('system', 'dark'), 'dark');
      assert.equal(resolveTheme('system', 'light'), 'light');
      assert.equal(resolveTheme('system', null), 'light');
      assert.equal(resolveTheme('system', undefined), 'light');
    });
  });

  describe('createThemeStore', () => {
    it('starts with system preference and hydrated=false', () => {
      const { adapter } = createMemoryStorage();
      const store = createThemeStore(adapter);

      assert.equal(store.getState().preference, 'system');
      assert.equal(store.getState().hydrated, false);
    });

    it('hydrate loads valid persisted preference and sets hydrated=true', async () => {
      const { adapter } = createMemoryStorage({
        initial: { [THEME_STORAGE_KEY]: 'dark' },
      });
      const store = createThemeStore(adapter);

      const loaded = await store.getState().hydrate();

      assert.equal(loaded, 'dark');
      assert.equal(store.getState().preference, 'dark');
      assert.equal(store.getState().hydrated, true);
    });

    it('hydrate falls back to system when stored value is invalid or missing', async () => {
      const { adapter } = createMemoryStorage({
        initial: { [THEME_STORAGE_KEY]: 'invalid-theme' },
      });
      const store = createThemeStore(adapter);

      const loaded = await store.getState().hydrate();

      assert.equal(loaded, 'system');
      assert.equal(store.getState().preference, 'system');
      assert.equal(store.getState().hydrated, true);
    });

    it('hydrate tolerates storage read errors and falls back to system', async () => {
      const { adapter } = createMemoryStorage({ throwOnGet: true });
      const store = createThemeStore(adapter);

      const loaded = await store.getState().hydrate();

      assert.equal(loaded, 'system');
      assert.equal(store.getState().preference, 'system');
      assert.equal(store.getState().hydrated, true);
    });

    it('setPreference updates state and persists to AsyncStorage key', async () => {
      const { adapter, data } = createMemoryStorage();
      const store = createThemeStore(adapter);

      await store.getState().setPreference('dark');
      assert.equal(store.getState().preference, 'dark');
      assert.equal(data.get(THEME_STORAGE_KEY), 'dark');

      await store.getState().setPreference('light');
      assert.equal(store.getState().preference, 'light');
      assert.equal(data.get(THEME_STORAGE_KEY), 'light');
    });

    it('setPreference still updates in-memory state when storage write fails', async () => {
      const { adapter } = createMemoryStorage({ throwOnSet: true });
      const store = createThemeStore(adapter);

      await store.getState().setPreference('dark');
      assert.equal(store.getState().preference, 'dark');
    });
  });
});
