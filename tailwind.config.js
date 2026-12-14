/** @type {import('tailwindcss').Config} */
// Colours are CSS variables (src/kit/tokens.css): the storefront runs on the light brand palette,
// the admin (.theme-admin) on its dark inverse. Each token is "R G B" so Tailwind's /opacity works.
const v = (name) => `rgb(var(--tw-${name}) / <alpha-value>)`;

import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url)).replace(/\\/g, '/');
const here = (p) => root + p.replace(/^\.\//, '');

export default {
  content: [here('./index.html'), here('./src/**/*.{js,jsx}')],
  theme: {
    extend: {
      colors: {
        ink: v('ink'),
        'ink-mid': v('ink-mid'),
        'ink-soft': v('ink-soft'),
        muted: v('muted'),
        accent: v('accent'),
        fg: v('fg'),
        gold: v('gold'),
        'gold-light': v('gold-light'),
        'gold-bright': v('gold-bright'),
        rose: v('rose'),
        'rose-light': v('rose-light'),
        'rose-deep': v('rose-deep'),
        line: v('line'),
        surface: {
          0: v('s0'),
          1: v('s1'),
          2: v('s2'),
          3: v('s3'),
          4: v('s4')
        }
      },
      fontFamily: {
        display: ['"Albert Sans"', 'system-ui', 'sans-serif'],
        serif2: ['"Albert Sans"', 'system-ui', 'sans-serif'],
        body: ['"Albert Sans"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        glow: '0 12px 32px rgb(var(--tw-ink) / 0.10)',
        lux: '0 20px 48px rgb(var(--tw-ink) / 0.14)'
      }
    }
  },
  plugins: []
};
