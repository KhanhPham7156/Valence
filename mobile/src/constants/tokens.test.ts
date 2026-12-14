import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Colors, Radii, Spacing, Typography } from './tokens.ts';

describe('design tokens', () => {
  it('defines identical semantic color keys for light and dark palettes', () => {
    const lightKeys = Object.keys(Colors.light).sort();
    const darkKeys = Object.keys(Colors.dark).sort();

    assert.deepEqual(lightKeys, darkKeys);
  });

  it('includes required Valence finance semantic and scaffold tokens', () => {
    const requiredKeys = [
      'text',
      'textSecondary',
      'background',
      'backgroundElement',
      'backgroundSelected',
      'card',
      'cardForeground',
      'muted',
      'mutedForeground',
      'border',
      'accent',
      'income',
      'incomeSubtle',
      'expense',
      'expenseSubtle',
      'warning',
      'warningSubtle',
      'transfer',
      'transferSubtle',
      'danger',
      'onDanger',
    ] as const;

    for (const key of requiredKeys) {
      assert.ok(Colors.light[key], `Missing light token: ${key}`);
      assert.ok(Colors.dark[key], `Missing dark token: ${key}`);
    }
  });

  it('exposes consistent spacing, radii, and tabular-nums typography presets', () => {
    assert.ok(Spacing.xs < Spacing.sm && Spacing.sm < Spacing.md && Spacing.md < Spacing.lg);
    assert.ok(Radii.sm < Radii.md && Radii.md < Radii.lg && Radii.lg < Radii.xl);
    assert.equal(Radii.full, 9999);
    assert.deepEqual(Typography.tabularNums.fontVariant, ['tabular-nums']);
    assert.ok(Typography.scale.base.fontSize > 0);
    assert.ok(Typography.scale.xl.lineHeight > Typography.scale.xl.fontSize);
  });
});
