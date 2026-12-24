import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');
function palette(theme: 'light' | 'dark') {
  const pattern =
    theme === 'light'
      ? /\[data-theme='light'\]\s*\{([^}]+)\}/
      : /\[data-theme='dark'\]\s*\{([^}]+)\}/;
  const declarations = css.match(pattern)?.[1] ?? '';
  return Object.fromEntries(
    [...declarations.matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,6});/gi)].map((match) => [
      match[1],
      match[2],
    ]),
  );
}
function luminance(hex: string) {
  if (!hex) throw new Error('Missing token');
  const value = hex.slice(1);
  const full =
    value.length === 3
      ? value
          .split('')
          .map((c) => c + c)
          .join('')
      : value;
  const rgb = [0, 2, 4]
    .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
for (const theme of ['light', 'dark'] as const) {
  describe(`${theme} semantic contrast`, () => {
    const colors = palette(theme);
    for (const [ink, background] of [
      ['ink', 'canvas'],
      ['ink', 'surface'],
      ['muted', 'surface'],
      ['on-primary', 'primary'],
      ['success', 'success-bg'],
      ['warning', 'warning-bg'],
      ['danger', 'danger-bg'],
      ['info', 'info-bg'],
    ]) {
      it(`${ink} on ${background} meets 4.5:1`, () =>
        expect(contrast(colors[ink], colors[background])).toBeGreaterThanOrEqual(4.5));
    }
    it('control border contrasted against surface', () =>
      expect(contrast(colors['control-line'], colors.surface)).toBeGreaterThanOrEqual(3));
  });
}
