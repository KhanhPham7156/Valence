import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { preloadRoute, routeLoaders } from './routeLoaders.ts';

describe('routeLoaders & preloadRoute', () => {
  it('registers loaders for all 8 protected application routes', () => {
    assert.deepEqual(Object.keys(routeLoaders).sort(), [
      '/accounts',
      '/admin',
      '/budgets',
      '/categories',
      '/recurring',
      '/settings',
      '/transactions',
      '/',
    ].sort());
  });

  it('deduplicates repeated preload calls and ignores unknown paths', async () => {
    let calls = 0;
    const cache = new Set<string>();
    const loaders = {
      '/accounts': async () => {
        calls += 1;
        return {};
      },
    };

    preloadRoute('/accounts', loaders, cache);
    preloadRoute('/accounts', loaders, cache);
    preloadRoute('/unknown', loaders, cache);

    await Promise.resolve();
    assert.equal(calls, 1);
    assert.equal(cache.has('/accounts'), true);
    assert.equal(cache.has('/unknown'), false);
  });

  it('evicts failed preload entries so transient chunk failures can be retried', async () => {
    let calls = 0;
    const cache = new Set<string>();
    const loaders = {
      '/budgets': async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error('Network error');
        }
        return {};
      },
    };

    preloadRoute('/budgets', loaders, cache);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(cache.has('/budgets'), false);

    preloadRoute('/budgets', loaders, cache);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(calls, 2);
    assert.equal(cache.has('/budgets'), true);
  });
});
