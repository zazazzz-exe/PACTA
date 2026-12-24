/** @type {import('tailwindcss').Config} */

// PACTA brand system (dark default, light), see docs/brand/BRAND.md. Values live as CSS variables in
// src/index.css (dark base, light override) so one class works in both themes.
// Colors are RGB channels: `rgb(var(--x) / <alpha-value>)` keeps opacity
// modifiers like `ring-accent/40` and `bg-canvas/95` working.
const c = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        canvas: c('canvas'),
        deep: c('deep'),
        paper: c('paper'),
        mist: c('mist'),
        hairline: { DEFAULT: 'var(--hairline)', strong: 'var(--hairline-strong)' },
        ink: c('ink'),
        slate: c('slate'),
        fog: c('fog'),
        accent: {
          DEFAULT: c('accent'),
          deep: c('accent-deep'),
          tint: c('accent-tint'),
          text: c('accent-text'),
          strong: c('accent-text-strong'),
        },
        'on-accent': c('on-accent'),
        // electric orange: Pacts and protection only
        pact: { DEFAULT: c('pact'), deep: c('pact-deep'), line: c('pact-line'), soft: 'var(--pact-soft)' },
        'on-pact': c('on-pact'),
        mint: { DEFAULT: c('mint'), soft: c('mint-soft') },
        deadline: { DEFAULT: c('deadline'), deep: c('deadline-deep'), tint: c('deadline-tint') },
        refund: { DEFAULT: c('refund'), deep: c('refund-deep'), tint: c('refund-tint') },
        carbon: c('carbon'),
        onyx: c('onyx'),
        grid: c('grid'),
        'panel-ink': c('panel-ink'),
        'panel-muted': c('panel-muted'),
        signal: { DEFAULT: c('signal'), amber: c('signal-amber'), red: c('signal-red') },
        footer: c('footer'),
        scrim: 'var(--scrim)',
      },
      // Blue and orange are used both as fills and as text, and the fills do not
      // pass as text everywhere, so the TEXT utilities point at the text tokens:
      // text-accent -> #7895FF / #3A55E0, text-pact -> #FF8A57 / #C2410C.
      textColor: {
        accent: {
          DEFAULT: c('accent-text'),
          deep: c('accent-text-strong'),
          tint: c('accent-tint'),
          text: c('accent-text'),
          strong: c('accent-text-strong'),
        },
        pact: { DEFAULT: c('pact-text'), line: c('pact-line') },
      },
      fontFamily: {
        sans: 'var(--font-sans)',
        mono: 'var(--font-mono)',
      },
      borderRadius: {
        card: 'var(--radius-card)',
        hero: 'var(--radius-hero)',
        tile: 'var(--radius-control)',
        control: 'var(--radius-control)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        pop: 'var(--shadow-pop)',
        glow: 'var(--glow-blue)',
        'glow-pact': 'var(--glow-pact)',
        coin: 'var(--coin-shade)',
        balance: 'var(--shadow-balance)',
      },
      backgroundImage: {
        balance: 'var(--balance-card)',
        'coin-usdc': 'var(--coin-usdc)',
        'coin-xlm': 'var(--coin-xlm)',
        'coin-eurc': 'var(--coin-eurc)',
      },
      borderColor: {
        card: 'var(--card-border)',
      },
      minHeight: { tap: '44px' },
      minWidth: { tap: '44px' },
      maxWidth: { app: '480px', 'app-wide': '560px' },
    },
  },
  plugins: [],
};
