export type BoardThemeName = 'tournament' | 'walnut' | 'slate';

export interface BoardTheme {
  name: string;
  light: string;
  dark: string;
  highlight: string;
  legalDot: string;
}

export const BOARD_THEMES: Record<BoardThemeName, BoardTheme> = {
  tournament: {
    name: 'Tempo Green',
    light: '#EEEED2',
    dark: '#769656',
    highlight: 'rgba(229, 143, 42, 0.50)',
    legalDot: 'rgba(38, 36, 33, 0.30)',
  },
  walnut: {
    name: 'Classic Walnut',
    light: '#EDE0C8',
    dark: '#9B6B43',
    highlight: 'rgba(246, 201, 69, 0.55)',
    legalDot: 'rgba(20, 20, 20, 0.28)',
  },
  slate: {
    name: 'Midnight Slate',
    light: '#CBD5E1',
    dark: '#475569',
    highlight: 'rgba(56, 189, 248, 0.45)',
    legalDot: 'rgba(15, 23, 42, 0.35)',
  },
};

export const COLORS = {
  bg: '#302E2B',
  surface: '#262421',
  surfaceLow: '#2B2926',
  surfaceElevated: '#383532',
  surfaceHigh: '#413E3A',
  border: '#494643',
  primary: '#81B64C',
  onPrimary: '#0E2000',
  primaryContainer: '#53841F',
  primaryMuted: 'rgba(129, 182, 76, 0.16)',
  accent: '#E58F2A',
  accentContainer: '#523310',
  onAccentContainer: '#FFE0BC',
  danger: '#FF897D',
  dangerContainer: '#690005',
  onDangerContainer: '#FFDAD6',
  textPrimary: '#F5F5F3',
  textSecondary: '#C3C2BE',
  textMuted: '#8E8C88',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const RADIUS = {
  sm: 4,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;
