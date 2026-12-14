import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_TOAST_DURATION_MS,
  MAX_VISIBLE_TOASTS,
  createToastStore,
} from './toastStore.ts';

describe('toastStore', () => {
  it('adds a toast with defaults and returns its id', () => {
    const store = createToastStore();

    const id = store.getState().show({ title: 'Saved', durationMs: 0 });

    assert.ok(id.startsWith('toast-'));
    const toasts = store.getState().toasts;
    assert.equal(toasts.length, 1);
    assert.deepEqual(toasts[0], {
      id,
      title: 'Saved',
      message: undefined,
      variant: 'info',
      durationMs: 0,
    });
  });

  it('uses DEFAULT_TOAST_DURATION_MS when durationMs is omitted', () => {
    const store = createToastStore();

    const id = store.getState().show({
      title: 'Synced',
      message: 'All accounts up to date',
      variant: 'success',
    });

    const item = store.getState().toasts[0];
    assert.equal(item.id, id);
    assert.equal(item.variant, 'success');
    assert.equal(item.durationMs, DEFAULT_TOAST_DURATION_MS);

    store.getState().clear();
  });

  it('dismisses a toast by id', () => {
    const store = createToastStore();
    const id1 = store.getState().show({ title: 'First', durationMs: 0 });
    const id2 = store.getState().show({ title: 'Second', durationMs: 0 });

    store.getState().dismiss(id1);

    assert.deepEqual(
      store.getState().toasts.map((item) => item.id),
      [id2],
    );
  });

  it('evicts the oldest toast when exceeding MAX_VISIBLE_TOASTS', () => {
    const store = createToastStore();
    const ids: string[] = [];

    for (let i = 0; i < MAX_VISIBLE_TOASTS + 2; i += 1) {
      ids.push(store.getState().show({ title: `Toast ${i}`, durationMs: 0 }));
    }

    assert.equal(store.getState().toasts.length, MAX_VISIBLE_TOASTS);
    assert.deepEqual(
      store.getState().toasts.map((item) => item.id),
      ids.slice(-MAX_VISIBLE_TOASTS),
    );
  });

  it('auto-dismisses after durationMs elapses', async () => {
    const store = createToastStore();

    store.getState().show({ title: 'Transient', durationMs: 25 });
    assert.equal(store.getState().toasts.length, 1);

    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(store.getState().toasts.length, 0);
  });

  it('clears all toasts and cancels pending timers', () => {
    const store = createToastStore();

    store.getState().show({ title: 'A', durationMs: 5000 });
    store.getState().show({ title: 'B', durationMs: 5000 });
    assert.equal(store.getState().toasts.length, 2);

    store.getState().clear();
    assert.equal(store.getState().toasts.length, 0);
  });
});
