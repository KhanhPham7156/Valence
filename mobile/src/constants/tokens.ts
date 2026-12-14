/**
 * Valence semantic design tokens aligned with Valence Web (frontend/src/index.css).
 * Kept free of react-native runtime imports so token invariants can be unit-tested in Node.
 */

export const Colors = {
  light: {
    // Core & Surfaces
    text: '#09090B',
    textSecondary: '#52525B',
    primary: '#18181B',
    onPrimary: '#FFFFFF',
    secondary: '#1E3A8A',
    onSecondary: '#FFFFFF',
    accent: '#1D4ED8',
    onAccent: '#FFFFFF',
    background: '#FAFAFA',
    backgroundElement: '#F4F4F5',
    backgroundSelected: '#E4E4E7',
    card: '#FFFFFF',
    cardForeground: '#09090B',
    muted: '#F4F4F5',
    mutedForeground: '#52525B',
    border: '#E4E4E7',
    inputBorder: '#71717A',
    danger: '#DC2626',
    onDanger: '#FFFFFF',
    ring: '#1D4ED8',
    backdrop: 'rgba(9, 9, 11, 0.6)',

    // Finance Semantic
    income: '#047857',
    incomeSubtle: '#ECFDF5',
    expense: '#B91C1C',
    expenseSubtle: '#FEF2F2',
    warning: '#B45309',
    warningSubtle: '#FFFBEB',
    transfer: '#1D4ED8',
    transferSubtle: '#EFF6FF',

    // Data Visualization
    chart1: '#1D4ED8',
    chart2: '#047857',
    chart3: '#B45309',
    chart4: '#6D28D9',
    chart5: '#0F766E',
    chartGrid: '#E4E4E7',
  },
  dark: {
    // Core & Surfaces
    text: '#FAFAFA',
    textSecondary: '#A1A1AA',
    primary: '#FAFAFA',
    onPrimary: '#18181B',
    secondary: '#60A5FA',
    onSecondary: '#18181B',
    accent: '#2563EB',
    onAccent: '#FFFFFF',
    background: '#09090B',
    backgroundElement: '#18181B',
    backgroundSelected: '#27272A',
    card: '#111113',
    cardForeground: '#FAFAFA',
    muted: '#18181B',
    mutedForeground: '#A1A1AA',
    border: '#27272A',
    inputBorder: '#71717A',
    danger: '#DC2626',
    onDanger: '#FFFFFF',
    ring: '#60A5FA',
    backdrop: 'rgba(9, 9, 11, 0.72)',

    // Finance Semantic
    income: '#34D399',
    incomeSubtle: 'rgba(16, 185, 129, 0.14)',
    expense: '#F87171',
    expenseSubtle: 'rgba(239, 68, 68, 0.14)',
    warning: '#FBBF24',
    warningSubtle: 'rgba(245, 158, 11, 0.14)',
    transfer: '#60A5FA',
    transferSubtle: 'rgba(59, 130, 246, 0.14)',

    // Data Visualization
    chart1: '#60A5FA',
    chart2: '#34D399',
    chart3: '#FBBF24',
    chart4: '#A78BFA',
    chart5: '#2DD4BF',
    chartGrid: '#27272A',
  },
} as const;

export type ThemePalette = (typeof Colors)['light'] | (typeof Colors)['dark'];
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const Radii = {
  sm: 4,
  md: 6,
  lg: 8,
  xl: 16,
  full: 9999,
} as const;

export const Typography = {
  scale: {
    xs: { fontSize: 12, lineHeight: 16 },
    sm: { fontSize: 13, lineHeight: 18 },
    base: { fontSize: 14, lineHeight: 20 },
    md: { fontSize: 15, lineHeight: 22 },
    lg: { fontSize: 18, lineHeight: 24 },
    xl: { fontSize: 24, lineHeight: 32 },
    xxl: { fontSize: 28, lineHeight: 36 },
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
} as const;
