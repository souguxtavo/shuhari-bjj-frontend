import { Platform } from 'react-native';

export const Colors = {
  dark: {
    canvas: '#0B0D10',
    surface: '#14181F',
    surfaceElevated: '#1D232D',
    borderSubtle: '#262E3B',
    textPrimary: '#F5F7FA',
    textSecondary: '#9CA6B8',
    textMuted: '#6B7588',
    brandPrimary: '#E11D48',
    brandPrimaryPressed: '#BE123C',
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#EF4444',
    info: '#3B82F6',
  },
  light: {
    canvas: '#F6F7F9',
    surface: '#FFFFFF',
    surfaceElevated: '#EEF1F5',
    borderSubtle: '#DDE2EA',
    textPrimary: '#11151C',
    textSecondary: '#525E70',
    textMuted: '#8490A3',
    brandPrimary: '#BE123C',
    brandPrimaryPressed: '#9F1239',
    success: '#16A34A',
    warning: '#D97706',
    danger: '#DC2626',
    info: '#2563EB',
  },
} as const;

export const BeltColors = {
  white: '#F8FAFC',
  gray: '#94A3B8',
  yellow: '#FACC15',
  orange: '#F97316',
  green: '#16A34A',
  blue: '#2563EB',
  purple: '#7C3AED',
  brown: '#78350F',
  black: '#111827',
  coralRed: '#DC2626',
} as const;

export type ThemeMode = keyof typeof Colors;
export type ThemePalette = (typeof Colors)[ThemeMode];

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;
