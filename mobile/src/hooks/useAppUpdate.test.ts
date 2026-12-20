import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createAppUpdateController,
  isAppUpdateSupported,
  type AppUpdateClient,
} from './useAppUpdateCore.ts';

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useAppUpdateCore', () => {
  describe('isAppUpdateSupported', () => {
    it('returns false when isDev is true', () => {
      assert.equal(isAppUpdateSupported({ isDev: true, platformOS: 'ios', isEnabled: true }), false);
      assert.equal(
        isAppUpdateSupported({ isDev: true, platformOS: 'android', isEnabled: true }),
        false,
      );
    });

    it('returns false on web', () => {
      assert.equal(isAppUpdateSupported({ isDev: false, platformOS: 'web', isEnabled: true }), false);
      assert.equal(isAppUpdateSupported({ isDev: false, platformOS: 'web' }), false);
    });

    it('returns false when isEnabled is false', () => {
      assert.equal(
        isAppUpdateSupported({ isDev: false, platformOS: 'ios', isEnabled: false }),
        false,
      );
      assert.equal(
        isAppUpdateSupported({ isDev: false, platformOS: 'android', isEnabled: false }),
        false,
      );
    });

    it('returns true for ios and android when not dev and not disabled', () => {
      assert.equal(isAppUpdateSupported({ isDev: false, platformOS: 'ios' }), true);
      assert.equal(isAppUpdateSupported({ isDev: false, platformOS: 'ios', isEnabled: true }), true);
      assert.equal(isAppUpdateSupported({ isDev: false, platformOS: 'android' }), true);
      assert.equal(
        isAppUpdateSupported({ isDev: false, platformOS: 'android', isEnabled: true }),
        true,
      );
    });
  });

  describe('createAppUpdateController', () => {
    it('returns unsupported early without calling update client or onUpdateReady', async () => {
      let checkCalls = 0;
      let fetchCalls = 0;
      let reloadCalls = 0;
      let readyCalls = 0;

      const client: AppUpdateClient = {
        async checkForUpdateAsync() {
          checkCalls += 1;
          return { isAvailable: true };
        },
        async fetchUpdateAsync() {
          fetchCalls += 1;
          return { isNew: true };
        },
        async reloadAsync() {
          reloadCalls += 1;
        },
      };

      const controller = createAppUpdateController({
        isSupported: () => false,
        client,
        onUpdateReady: () => {
          readyCalls += 1;
        },
      });

      const outcome = await controller.checkAndFetch();

      assert.equal(outcome, 'unsupported');
      assert.equal(checkCalls, 0);
      assert.equal(fetchCalls, 0);
      assert.equal(reloadCalls, 0);
      assert.equal(readyCalls, 0);
    });

    it('returns up-to-date when checkForUpdateAsync reports no update available', async () => {
      let fetchCalls = 0;
      let readyCalls = 0;

      const controller = createAppUpdateController({
        isSupported: () => true,
        client: {
          async checkForUpdateAsync() {
            return { isAvailable: false };
          },
          async fetchUpdateAsync() {
            fetchCalls += 1;
            return { isNew: true };
          },
          async reloadAsync() {},
        },
        onUpdateReady: () => {
          readyCalls += 1;
        },
      });

      const outcome = await controller.checkAndFetch();

      assert.equal(outcome, 'up-to-date');
      assert.equal(fetchCalls, 0);
      assert.equal(readyCalls, 0);
    });

    it('returns up-to-date when fetchUpdateAsync reports isNew is false', async () => {
      let readyCalls = 0;

      const controller = createAppUpdateController({
        isSupported: () => true,
        client: {
          async checkForUpdateAsync() {
            return { isAvailable: true };
          },
          async fetchUpdateAsync() {
            return { isNew: false };
          },
          async reloadAsync() {},
        },
        onUpdateReady: () => {
          readyCalls += 1;
        },
      });

      const outcome = await controller.checkAndFetch();

      assert.equal(outcome, 'up-to-date');
      assert.equal(readyCalls, 0);
    });

    it('returns downloaded, invokes onUpdateReady once, and wires reload to reloadAsync', async () => {
      let reloadCalls = 0;
      const readyCallbacks: (() => Promise<void>)[] = [];

      const controller = createAppUpdateController({
        isSupported: () => true,
        client: {
          async checkForUpdateAsync() {
            return { isAvailable: true };
          },
          async fetchUpdateAsync() {
            return { isNew: true };
          },
          async reloadAsync() {
            reloadCalls += 1;
          },
        },
        onUpdateReady: (reload) => {
          readyCallbacks.push(reload);
        },
      });

      const outcome = await controller.checkAndFetch();

      assert.equal(outcome, 'downloaded');
      assert.equal(readyCallbacks.length, 1);

      await readyCallbacks[0]();
      assert.equal(reloadCalls, 1);
    });

    it('deduplicates concurrent checkAndFetch calls to a single check, fetch, and notification', async () => {
      const checkDeferred = createDeferred<{ isAvailable: boolean }>();
      const fetchDeferred = createDeferred<{ isNew?: boolean }>();
      let checkCalls = 0;
      let fetchCalls = 0;
      let readyCalls = 0;

      const controller = createAppUpdateController({
        isSupported: () => true,
        client: {
          checkForUpdateAsync() {
            checkCalls += 1;
            return checkDeferred.promise;
          },
          fetchUpdateAsync() {
            fetchCalls += 1;
            return fetchDeferred.promise;
          },
          async reloadAsync() {},
        },
        onUpdateReady: () => {
          readyCalls += 1;
        },
      });

      const first = controller.checkAndFetch();
      const second = controller.checkAndFetch();

      assert.equal(checkCalls, 1);
      checkDeferred.resolve({ isAvailable: true });
      await Promise.resolve();
      assert.equal(fetchCalls, 1);

      fetchDeferred.resolve({ isNew: true });
      const [outcome1, outcome2] = await Promise.all([first, second]);

      assert.equal(outcome1, 'downloaded');
      assert.equal(outcome2, 'downloaded');
      assert.equal(checkCalls, 1);
      assert.equal(fetchCalls, 1);
      assert.equal(readyCalls, 1);
    });

    it('returns already-ready on subsequent calls without re-checking or re-notifying', async () => {
      let checkCalls = 0;
      let fetchCalls = 0;
      let readyCalls = 0;

      const controller = createAppUpdateController({
        isSupported: () => true,
        client: {
          async checkForUpdateAsync() {
            checkCalls += 1;
            return { isAvailable: true };
          },
          async fetchUpdateAsync() {
            fetchCalls += 1;
            return { isNew: true };
          },
          async reloadAsync() {},
        },
        onUpdateReady: () => {
          readyCalls += 1;
        },
      });

      assert.equal(await controller.checkAndFetch(), 'downloaded');
      assert.equal(await controller.checkAndFetch(), 'already-ready');
      assert.equal(await controller.checkAndFetch(), 'already-ready');

      assert.equal(checkCalls, 1);
      assert.equal(fetchCalls, 1);
      assert.equal(readyCalls, 1);
    });

    it('swallows checkForUpdateAsync errors, returns error, and allows retry', async () => {
      let attempt = 0;
      let readyCalls = 0;

      const controller = createAppUpdateController({
        isSupported: () => true,
        client: {
          async checkForUpdateAsync() {
            attempt += 1;
            if (attempt === 1) {
              throw new Error('Network offline');
            }
            return { isAvailable: true };
          },
          async fetchUpdateAsync() {
            return { isNew: true };
          },
          async reloadAsync() {},
        },
        onUpdateReady: () => {
          readyCalls += 1;
        },
      });

      assert.equal(await controller.checkAndFetch(), 'error');
      assert.equal(readyCalls, 0);

      assert.equal(await controller.checkAndFetch(), 'downloaded');
      assert.equal(readyCalls, 1);
    });

    it('swallows fetchUpdateAsync errors, returns error, and allows retry', async () => {
      let fetchAttempt = 0;
      let readyCalls = 0;

      const controller = createAppUpdateController({
        isSupported: () => true,
        client: {
          async checkForUpdateAsync() {
            return { isAvailable: true };
          },
          async fetchUpdateAsync() {
            fetchAttempt += 1;
            if (fetchAttempt === 1) {
              throw new Error('Download failed');
            }
            return { isNew: true };
          },
          async reloadAsync() {},
        },
        onUpdateReady: () => {
          readyCalls += 1;
        },
      });

      assert.equal(await controller.checkAndFetch(), 'error');
      assert.equal(readyCalls, 0);

      assert.equal(await controller.checkAndFetch(), 'downloaded');
      assert.equal(readyCalls, 1);
    });

    it('swallows reloadAsync rejections in the reload callback', async () => {
      let capturedReload: (() => Promise<void>) | undefined;

      const controller = createAppUpdateController({
        isSupported: () => true,
        client: {
          async checkForUpdateAsync() {
            return { isAvailable: true };
          },
          async fetchUpdateAsync() {
            return { isNew: true };
          },
          async reloadAsync() {
            throw new Error('Reload failed');
          },
        },
        onUpdateReady: (reload) => {
          capturedReload = reload;
        },
      });

      assert.equal(await controller.checkAndFetch(), 'downloaded');
      assert.ok(capturedReload);
      await assert.doesNotReject(() => capturedReload!());
    });
  });
});
