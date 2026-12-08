/**
 * EduAttend — Centralized Semantic Design Tokens (WCAG 2.2 AA Verified)
 * Supports full Light Mode & Dark Mode palettes.
 */

export const tokens = {
  light: {
    background: '#FFF8F6',
    surface: '#FFFFFF',
    surfaceHover: '#FFF0F3',
    surfaceBlush: '#FFE4D8',
    card: '#FFFFFF',
    cardForeground: '#292126',
    border: '#EADDE0',
    borderHover: '#f0abb9',
    textPrimary: '#292126',
    textSecondary: '#53434B', // > 8:1 contrast against white / #FFF8F6
    textMuted: '#6E5F67',     // > 4.8:1 contrast
    primary: '#800021',
    primaryForeground: '#FFFFFF',
    accent: '#881144',
    secondary: '#243A66',
    destructive: '#E11D48',
    warning: '#D97706',
    success: '#059669',
    info: '#2563EB',
  },
  dark: {
    background: '#140D11',
    surface: '#1e151b',
    surfaceHover: '#291b24',
    surfaceBlush: '#301722',
    card: '#1e151b',
    cardForeground: '#fcf6f8',
    border: '#38232c',
    borderHover: '#5a3040',
    textPrimary: '#fcf6f8',
    textSecondary: '#d1c3cb', // > 8.5:1 contrast against #1e151b
    textMuted: '#a89aa1',     // > 5.5:1 contrast
    primary: '#f0abb9',
    primaryForeground: '#400010',
    accent: '#e47a92',
    secondary: '#7a9fd6',
    destructive: '#FB7185',
    warning: '#FBBF24',
    success: '#34D399',
    info: '#60A5FA',
  },
  colors: {
    burgundy: {
      50: '#fdf2f4',
      100: '#fbe6e9',
      200: '#f7d0d7',
      300: '#f0abb9',
      400: '#e47a92',
      500: '#d34d6f',
      600: '#b92b52',
      700: '#9b1b40',
      800: '#800021', // Primary Brand #800021
      900: '#6d0722',
      950: '#400010',
      DEFAULT: '#800021',
    },
    wine: {
      50: '#fdf2f6',
      100: '#fce7ee',
      200: '#fad0df',
      300: '#f6a9c4',
      400: '#f076a1',
      500: '#e3477e',
      600: '#cf2862',
      700: '#b2194d',
      800: '#881144',
      900: '#79163e',
      950: '#46071f',
      DEFAULT: '#881144',
    },
    slateDark: {
      50: '#f4f6fa',
      100: '#e8edf4',
      200: '#cbd6e7',
      300: '#9fb4d4',
      400: '#6d8ebd',
      500: '#496da7',
      600: '#38568e',
      700: '#2e4573',
      800: '#243A66',
      900: '#233454',
      950: '#151f33',
      DEFAULT: '#243A66',
    },
  },
  borderRadius: {
    sm: '8px',
    md: '12px',
    lg: '14px',
    xl: '18px',
    '2xl': '22px',
    full: '9999px',
  },
  transitions: {
    theme: '280ms cubic-bezier(0.16, 1, 0.3, 1)',
    card: '220ms cubic-bezier(0.16, 1, 0.3, 1)',
    button: '150ms cubic-bezier(0.16, 1, 0.3, 1)',
  },
};

export default tokens;
