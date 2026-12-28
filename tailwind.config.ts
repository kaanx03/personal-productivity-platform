import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

/**
 * Aura design system — snow white.
 *
 * The interface itself is achromatic: paper, ink, and one near-black for actions. All
 * colour in the product comes from a single five-step ramp (red → deep green) that
 * encodes how close a habit is to its goal. Because the UI adds no colour of its own,
 * that ramp is never competing with anything, and a glance at a screen is a glance at
 * progress.
 *
 * Do not add an accent hue. If something needs emphasis, it needs weight, size, or space.
 */

/** A neutral read from its CSS variable, so opacity modifiers (`bg-ink/35`) still work. */
const v = (name: string): string => `rgb(var(--c-${name}) / <alpha-value>)`;

/**
 * A surface: the same, times `--a-surface` or `--a-sunken` (1 unless set). Paper is opaque
 * everywhere but inside `.glass` (`index.css`), where the Study page's picture shows through
 * its cards, and through the wells in them a little less.
 */
const surface = (name: string, alpha: 'surface' | 'sunken'): string =>
  `rgb(var(--c-${name}) / calc(<alpha-value> * var(--a-${alpha}, 1)))`;

/**
 * GT Standard, one typeface. Open Sans is only behind it for the letters its trial cuts
 * draw wrong (accented Latin in a name typed by hand — see `fonts.css`).
 */
const FALLBACK = ['Open Sans', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'];

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['GT Standard L', ...FALLBACK],
        sans: ['GT Standard M', ...FALLBACK],
        ui: ['GT Standard S', ...FALLBACK],
        mono: ['GT Standard Mono', 'ui-monospace', 'Consolas', 'monospace'],
      },

      fontSize: {
        display: ['40px', { lineHeight: '44px', letterSpacing: '-0.024em', fontWeight: '300' }],
        'display-sm': ['30px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '300' }],

        'title-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.016em', fontWeight: '500' }],
        'title-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.01em', fontWeight: '500' }],
        'title-sm': ['15px', { lineHeight: '20px', letterSpacing: '-0.005em', fontWeight: '500' }],

        body: ['14px', { lineHeight: '22px', fontWeight: '400' }],
        // A field typed into on a phone: under 16px, Safari zooms the page into it.
        field: ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '19px', fontWeight: '400' }],
        meta: ['12px', { lineHeight: '16px', fontWeight: '400' }],

        // The only uppercase in the system, and only at these two sizes.
        label: ['11px', { lineHeight: '14px', letterSpacing: '0.07em', fontWeight: '500' }],
        'label-strong': [
          '11px',
          { lineHeight: '14px', letterSpacing: '0.07em', fontWeight: '600' },
        ],

        button: ['13px', { lineHeight: '16px', letterSpacing: '0.004em', fontWeight: '500' }],
        'button-sm': ['12px', { lineHeight: '15px', letterSpacing: '0.01em', fontWeight: '500' }],
        nav: ['14px', { lineHeight: '18px', letterSpacing: '-0.004em', fontWeight: '500' }],
        // A page's name under its icon in the phone's bar: up to eight across 360px.
        tab: ['11px', { lineHeight: '13px', letterSpacing: '-0.01em', fontWeight: '500' }],

        // A meditation's clock: the one figure on its screen, read at a glance.
        'num-3xl': ['60px', { lineHeight: '64px', letterSpacing: '-0.035em', fontWeight: '300' }],
        // The focus timer's countdown, which has to read from across a desk.
        'num-2xl': ['46px', { lineHeight: '50px', letterSpacing: '-0.03em', fontWeight: '300' }],
        'num-xl': ['36px', { lineHeight: '40px', letterSpacing: '-0.028em', fontWeight: '300' }],
        'num-lg': ['25px', { lineHeight: '30px', letterSpacing: '-0.02em', fontWeight: '400' }],
        'num-md': ['17px', { lineHeight: '22px', letterSpacing: '-0.012em', fontWeight: '500' }],
        'num-sm': ['13px', { lineHeight: '18px', fontWeight: '400' }],
      },

      colors: {
        /**
         * Paper and ink, both warm.
         *
         * They used to be cold — a blue-white `#fbfbfc` against a blue-black `#16171b`.
         * Neutrals that sit on the blue side of grey read as clinical, and with the habit
         * photographs held back the whole screen felt unlit. The hues here are barely
         * there (a few degrees toward yellow) but they are consistent, and consistency is
         * what the eye reads as warmth. Still achromatic: nothing here is a colour.
         */
        //
        // Every neutral is a CSS variable holding an RGB triplet (`index.css`), so a page
        // can swap the whole set at once: the Gym page turns the same components night-dark
        // by setting `data-theme="night"` on <html>, without a second copy of any of them.
        // The light values are the ones described above; the night values are the same
        // warm neutrals, inverted.
        canvas: v('canvas'),
        surface: surface('surface', 'surface'),
        'surface-sunken': surface('surface-sunken', 'sunken'),
        'surface-sunken-hover': surface('surface-sunken-hover', 'sunken'),
        'surface-hover': surface('surface-hover', 'surface'),

        ink: v('ink'),
        'ink-2': v('ink-2'),
        'ink-3': v('ink-3'),
        'ink-4': v('ink-4'),

        scrim: v('scrim'),
        hairline: 'rgb(var(--c-ink) / 0.08)',
        'hairline-strong': 'rgb(var(--c-ink) / 0.14)',

        // Actions. Near-black, not a hue — the ramp owns colour in this product. On a
        // night page the action inverts to near-white, so text on it is `on-action`
        // rather than a hard-coded white.
        action: {
          DEFAULT: v('action'),
          hover: v('action-hover'),
          press: v('action-press'),
          soft: v('action-soft'),
        },
        'on-action': v('on-action'),
        // Text on a white pane over a photograph. Dark in both themes — see `index.css`.
        'on-white': v('on-white'),

        danger: { DEFAULT: '#c0392f', soft: '#fdeeec', ink: '#8a231b' },
        // Red as words rather than a fill: lighter at night, so it still clears 4.5:1.
        'danger-text': v('danger-text'),

        /**
         * The ramp. One step per fifth of the way to a goal; `scale-0` is "not started".
         * These five values are the product's entire palette.
         */
        scale: {
          0: '#d9dade',
          1: '#c4473f',
          2: '#e3883c',
          3: '#e8c249',
          4: '#55a45c',
          5: '#2c6e4c',
        },
      },

      borderRadius: {
        DEFAULT: '8px',
        sm: '6px',
        md: '12px',
        lg: '16px',
        xl: '22px',
      },

      boxShadow: {
        raise: '0 1px 2px rgba(22,23,27,0.05), 0 1px 3px rgba(22,23,27,0.04)',
        'raise-hover': '0 10px 26px -10px rgba(22,23,27,0.22), 0 2px 5px rgba(22,23,27,0.06)',
        card: '0 1px 2px rgba(22,23,27,0.06), 0 8px 24px -14px rgba(22,23,27,0.24)',
        panel: '0 32px 80px -28px rgba(12,13,16,0.38), 0 2px 10px rgba(12,13,16,0.08)',
        inset: 'inset 0 1px 2px rgba(22,23,27,0.05)',
        // Focus is a halo, never a browser outline.
        focus: '0 0 0 2px #ffffff, 0 0 0 4px rgba(22,23,27,0.55)',
        'focus-dark': '0 0 0 2px rgba(0,0,0,0.5), 0 0 0 4px rgba(255,255,255,0.85)',
      },

      transitionTimingFunction: {
        out: 'cubic-bezier(0.2, 0.8, 0.25, 1)',
        'in-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
        settle: 'cubic-bezier(0.34, 1.26, 0.64, 1)',
        // For the panel: fast start, long glide. The one curve that reads as "native".
        glide: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },

      transitionDuration: {
        1: '110ms',
        2: '180ms',
        3: '260ms',
        4: '420ms',
      },

      spacing: {
        gutter: '28px',
        section: '40px',
      },
    },
  },
  plugins: [forms],
} satisfies Config;
