import type { Config } from 'tailwindcss';

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Master Burgundy Identity
        burgundy: {
          50: '#fdf2f4',
          100: '#fbe6e9',
          200: '#f7d0d7',
          300: '#f0abb9',
          400: '#e47a92',
          500: '#d34d6f',
          600: '#b92b52',
          700: '#9b1b40',
          800: '#800021', // Primary #800021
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
          800: '#881144', // Dark Wine #881144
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
          800: '#243A66', // Deep Slate #243A66
          900: '#233454',
          950: '#151f33',
          DEFAULT: '#243A66',
        },
        dustyRose: {
          light: '#e898ad',
          DEFAULT: '#C24366',
          dark: '#9e2d4d',
        },
        rosePink: {
          light: '#ffa3d1',
          DEFAULT: '#FF69B4',
          dark: '#d94291',
        },
        canvas: {
          bg: '#FFF8F6',
          surface: '#FFFFFF',
          blush: '#FFE4D8',
          border: '#EADDE0',
        },
        ink: {
          primary: '#292126',
          secondary: '#81747A',
          muted: '#a89ca2',
        },
        // Backward-compatible aliases
        brand: {
          50: '#fdf2f4',
          100: '#fbe6e9',
          200: '#f7d0d7',
          300: '#f0abb9',
          400: '#e47a92',
          500: '#d34d6f',
          600: '#881144',
          700: '#800021',
          800: '#6d0722',
          900: '#400010',
          DEFAULT: '#800021',
        },
        primary: {
          50: '#fdf2f4',
          100: '#fbe6e9',
          200: '#f7d0d7',
          300: '#f0abb9',
          400: '#e47a92',
          500: '#881144',
          600: '#800021',
          700: '#800021',
          800: '#6d0722',
          900: '#400010',
          DEFAULT: '#800021',
        },
        present: {
          light: '#ecfdf5',
          DEFAULT: '#10B981',
          dark: '#059669',
        },
        absent: {
          light: '#fdf2f4',
          DEFAULT: '#800021',
          dark: '#6d0722',
        },
      },
      borderRadius: {
        'xl': '14px',
        '2xl': '18px',
        '3xl': '22px',
        '4xl': '28px',
      },
      boxShadow: {
        'crimson-subtle': '0 2px 8px -2px rgba(128, 0, 33, 0.05), 0 1px 3px 0 rgba(41, 33, 38, 0.03)',
        'crimson-card': '0 4px 20px -2px rgba(128, 0, 33, 0.07), 0 2px 6px -1px rgba(36, 58, 102, 0.04)',
        'crimson-layered': '0 12px 32px -4px rgba(128, 0, 33, 0.12), 0 4px 12px -2px rgba(36, 58, 102, 0.06)',
        'crimson-glow': '0 0 24px -2px rgba(128, 0, 33, 0.28)',
        'wine-glow': '0 0 24px -2px rgba(136, 17, 68, 0.26)',
        'slate-glow': '0 0 20px -2px rgba(36, 58, 102, 0.22)',
      },
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['Inter', '"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Geist Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
