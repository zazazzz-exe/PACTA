import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkContrast } from '../../../scripts/check-contrast';

// Build guard: the same WCAG AA check as `node scripts/check-contrast.ts`, run
// against the real tokens in src/index.css. Body text 4.5:1; icons, large text
// and focus rings 3:1.
const css = readFileSync(fileURLToPath(new URL('../index.css', import.meta.url)), 'utf8');
const results = checkContrast(css);

describe('design tokens meet WCAG AA', () => {
  it('checks both app themes, the landing page in both and the proof panel', () => {
    const themes = new Set(results.map((r) => r.theme));
    expect([...themes].sort()).toEqual(['dark', 'landing dark', 'landing light', 'light', 'panel']);
    expect(results.length).toBeGreaterThan(100);
  });

  it.each(results.map((r) => [`${r.theme}: ${r.fg} on ${r.bg}`, r] as const))('%s', (_name, r) => {
    expect(r.ratio, `${r.ratio.toFixed(2)}:1, needs ${r.need}:1`).toBeGreaterThanOrEqual(r.need);
  });

  it('uses electric blue for money and electric orange for Pacts', () => {
    expect(css).toMatch(/--accent: 69 98 242;/);
    expect(css).toMatch(/--pact: 255 95 31;/);
  });

  it('keeps the glow budget: 20px glows at 0.35 (blue) and 0.30 (orange), about half in light mode', () => {
    const alphas = (name: string) =>
      [...css.matchAll(new RegExp(`--glow-${name}: 0 0 20px rgba\\([^)]*, ([0-9.]+)\\)`, 'g'))].map((m) => Number(m[1]));
    expect(alphas('blue')).toEqual([0.35, 0.18]);
    expect(alphas('pact')).toEqual([0.3, 0.15]);
  });
});
