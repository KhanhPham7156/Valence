import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ADMIN_NAV_ITEM,
  NAV_ITEMS,
  getPageTitle,
  getVisibleNavItems,
} from './navigation.ts';

describe('navigation', () => {
  it('returns the 7 standard nav items for regular users', () => {
    const items = getVisibleNavItems({
      id: 1,
      email: 'user@example.com',
      role: 'ROLE_USER',
    });
    assert.equal(items.length, NAV_ITEMS.length);
    assert.equal(items.length, 7);
    assert.equal(
      items.some((item) => item.to === ADMIN_NAV_ITEM.to),
      false,
    );
  });

  it('includes the Admin nav item when user has ROLE_ADMIN', () => {
    const items = getVisibleNavItems({
      id: 2,
      email: 'admin@example.com',
      role: 'ROLE_ADMIN',
    });
    assert.equal(items.length, 8);
    assert.equal(items[items.length - 1]?.to, '/admin');
    assert.equal(items[items.length - 1]?.label, 'Admin');
  });

  it('resolves page headings for all known routes and falls back to Dashboard', () => {
    assert.equal(getPageTitle('/'), 'Dashboard');
    assert.equal(getPageTitle('/transactions'), 'Transactions');
    assert.equal(getPageTitle('/transactions/123'), 'Transactions');
    assert.equal(getPageTitle('/accounts'), 'Accounts');
    assert.equal(getPageTitle('/budgets'), 'Budgets');
    assert.equal(getPageTitle('/recurring'), 'Recurring');
    assert.equal(getPageTitle('/categories'), 'Categories');
    assert.equal(getPageTitle('/settings'), 'Settings');
    assert.equal(getPageTitle('/admin'), 'Admin Console');
    assert.equal(getPageTitle('/unknown-path'), 'Dashboard');
  });
});
