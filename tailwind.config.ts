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

const FALLBACK = ['Open Sans', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'];

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['GT Standard L', ...FALLBACK],
        // The Gym page's voice: the display cut, compressed and black. The one place type
        // is allowed to shout.
        compressed: ['GT Standard L Compressed', 'Impact', ...FALLBACK],
        sans: ['GT Standard M', ...FALLBACK],
        ui: ['GT Standard S', ...FALLBACK],
        mono: ['GT Standard Mono', 'ui-monospace', 'Consolas', 'monospace'],
      },

      fontSize: {
        display: ['40px', { lineHeight: '44px', letterSpacing: '-0.024em', fontWeight: '300' }],
        // The Gym page's compressed black: posters, not paragraphs. Uppercase is allowed
        // at these two sizes and nowhere else outside `label`. Nothing smaller — below
        // about 40px the black compressed cut closes up and stops being legible.
        poster: ['96px', { lineHeight: '84px', letterSpacing: '0.004em', fontWeight: '900' }],
        'poster-md': ['44px', { lineHeight: '42px', letterSpacing: '0.01em', fontWeight: '900' }],
        'display-sm': ['30px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '300' }],

        'title-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.016em', fontWeight: '500' }],
        'title-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.01em', fontWeight: '500' }],
        'title-sm': ['15px', { lineHeight: '20px', letterSpacing: '-0.005em', fontWeight: '500' }],

        body: ['14px', { lineHeight: '22px', fontWeight: '400' }],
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
        surface: v('surface'),
        'surface-sunken': v('surface-sunken'),
        'surface-sunken-hover': v('surface-sunken-hover'),
        'surface-hover': v('surface-hover'),

        ink: v('ink'),
        'ink-2': v('ink-2'),
        'ink-3': v('ink-3'),
        'ink-4': v('ink-4'),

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

        danger: { DEFAULT: '#c0392f', soft: '#fdeeec', ink: '#8a231b' },

        /**
         * The ramp. One step per fifth of the way to a goal; `scale-0` is "not started".
         * These five values are the product's entire palette.
         */
        scale: {
          0: '#d9dade',
          1: '#d1544c',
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
