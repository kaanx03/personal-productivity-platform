import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

/**
 * Design tokens ported verbatim from the `tailwind.config` block in `aura-design.html`.
 * Do not change a value here without changing the design reference first.
 */
const SANS = ['Open Sans', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'];

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'azure-sky': '#2579de',
        'azure-deep': '#134882',
        'azure-pale': '#eef5fc',
        primary: '#004a93',
        'primary-container': '#1b62b7',
        'on-primary': '#ffffff',
        secondary: '#ae3022',
        'terracotta-dark': '#93291d',
        'terracotta-soft': '#fdf1ee',
        'secondary-fixed': '#ffdad4',
        'secondary-fixed-dim': '#ffb4a8',
        'on-secondary': '#ffffff',
        'gold-leaf': '#b58734',
        tertiary: '#644500',
        'tertiary-container': '#835b01',
        'tertiary-fixed': '#ffdeaa',
        'on-tertiary': '#ffffff',
        'surface-bright': '#fff9ef',
        'surface-container-low': '#faf3e7',
        'surface-container-high': '#eee7dc',
        'inverse-surface': '#333029',
        'on-surface': '#1e1b15',
        'on-surface-variant': '#424752',
        'stone-surface': '#faf7f2',
        'stone-bg': '#f4ede2',
        'stone-variant': '#ece4d6',
        'stone-border': '#ded5c5',
        'stone-muted': '#8c8577',
        'charcoal-ink': '#1e1f22',
        error: '#ba1a1a',
      },
      borderRadius: { DEFAULT: '0.125rem', lg: '0.25rem', xl: '0.5rem' },
      fontFamily: { sans: SANS },
      fontSize: {
        'display-hero': [
          '46px',
          { lineHeight: '54px', letterSpacing: '-0.025em', fontWeight: '300' },
        ],
        'display-hero-mobile': [
          '32px',
          { lineHeight: '40px', letterSpacing: '-0.02em', fontWeight: '300' },
        ],
        'data-metric': [
          '34px',
          { lineHeight: '40px', letterSpacing: '-0.02em', fontWeight: '300' },
        ],
        'headline-lg': [
          '28px',
          { lineHeight: '36px', letterSpacing: '-0.015em', fontWeight: '600' },
        ],
        'headline-md': [
          '21px',
          { lineHeight: '28px', letterSpacing: '-0.01em', fontWeight: '600' },
        ],
        'headline-sm': ['16px', { lineHeight: '24px', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '26px' }],
        'body-md': ['14px', { lineHeight: '22px' }],
        'body-sm': ['13px', { lineHeight: '20px' }],
        'label-md': ['11px', { lineHeight: '16px', letterSpacing: '0.07em', fontWeight: '600' }],
        'label-sm': ['10px', { lineHeight: '14px', letterSpacing: '0.09em', fontWeight: '600' }],
      },
    },
  },
  plugins: [forms],
} satisfies Config;
