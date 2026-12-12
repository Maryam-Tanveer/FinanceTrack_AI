// @vitest-environment node
/**
 * Every accent preset must pass WCAG AA in light and dark mode (DESIGN_SYSTEM.md §3).
 * Reads styles/theme.css, resolves the accent variables per preset and computes contrast.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACCENTS } from '@/config/appearance.config';

const css = readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf8');

/** Declarations inside the first block whose selector matches exactly. */
const block = (selector: string): Record<string, string> => {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return {};
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1] ?? '', (match[2] ?? '').trim()]),
  );
};

const tokens = (accent: string, mode: 'light' | 'dark'): Record<string, string> => {
  const roots = [...css.matchAll(/^:root \{/gm)].map((match) => match.index ?? 0);
  const rootVars = roots.reduce<Record<string, string>>((all, index) => {
    const body = css.slice(css.indexOf('{', index) + 1, css.indexOf('}', index));
    for (const match of body.matchAll(/(--[\w-]+):\s*([^;]+);/g))
      all[match[1] ?? ''] = (match[2] ?? '').trim();
    return all;
  }, {});
  return { ...rootVars, ...block(`[data-accent='${accent}']`), ...(mode === 'dark' ? block('.dark') : {}) };
};

const resolve = (value: string, vars: Record<string, string>, depth = 0): string =>
  depth > 5
    ? value
    : value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => resolve(vars[name] ?? '', vars, depth + 1));

/** Relative luminance of an `oklch(L C H)` color. */
const luminance = (color: string): number => {
  const match = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(color);
  if (!match) throw new Error(`Not a plain oklch color: ${color}`);
  const [lightness, chroma, hue] = [Number(match[1]), Number(match[2]), (Number(match[3]) * Math.PI) / 180];
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  const red = clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const green = clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const blue = clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrast = (first: string, second: string): number => {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
};

const TEXT_PAIRS = [
  ['--foreground', '--background'],
  ['--muted-foreground', '--background'],
  ['--muted-foreground', '--muted'],
  ['--primary-foreground', '--primary'],
  ['--income', '--background'],
  ['--destructive', '--background'],
] as const;

describe.each(ACCENTS.map((accent) => accent.value))('accent "%s"', (accent) => {
  it.each(['light', 'dark'] as const)('passes WCAG AA in %s mode', (mode) => {
    const vars = tokens(accent, mode);
    const color = (name: string) => resolve(vars[name] ?? '', vars);
    for (const [text, surface] of TEXT_PAIRS) {
      expect(contrast(color(text), color(surface)), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
    // The primary color as a UI element (focus, active nav) against the canvas.
    expect(
      contrast(color('--primary'), color('--background')),
      'primary on background',
    ).toBeGreaterThanOrEqual(3);
  });
});
