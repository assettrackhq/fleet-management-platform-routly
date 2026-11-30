/// <reference types="node" />
// The reference is needed here and nowhere else in the frontend: this is the
// only test that reads a file, and TypeScript 6 no longer picks @types/node up
// implicitly for a project that does not list it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import tokensJson from '@routly/tokens/tokens.json';

/**
 * The parts of the pre-commit checklist a person cannot do reliably.
 *
 * "Both themes render correctly" and "minimum touch target 44px" were checked
 * by looking, which finds a theme that is obviously broken and misses the one
 * that is merely unreadable — the palette replacement measured 262 raw Tailwind
 * shades on the cards, every 500 below AA and `text-yellow-500` at 1.92:1. The
 * lint rule that replaced them catches the class name; nothing caught the
 * ratio, and nothing stopped a token being defined in one mode and forgotten in
 * the other.
 *
 * Both are properties of two files in `@routly/tokens` and `@routly/ui`, so
 * they are measured here rather than rendered: `tokens.json`, which carries
 * every token resolved to sRGB for both modes, and `base.css`, which is where
 * the touch-target floor lives. Both ship from the design-system packages now,
 * so what is measured here holds for the admin console as well.
 */

export type Mode = 'light' | 'dark';

export const tokens = tokensJson as Record<Mode, Record<string, string>>;

// Read rather than imported: `?raw` hands this back after Vite's CSS pipeline
// has had it, and what the phone obeys is the file as written.
export const baseCss = readFileSync(
  resolve(import.meta.dirname, '../../../../packages/ui/base.css'),
  'utf8'
);

export const MODES: Mode[] = ['light', 'dark'];
/** WCAG 2.1 AA for body text. */
export const AA = 4.5;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    Number.parseInt(h.slice(0, 2), 16),
    Number.parseInt(h.slice(2, 4), 16),
    Number.parseInt(h.slice(4, 6), 16),
  ];
}

export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** What a translucent wash actually resolves to, which is what the eye reads. */
export function over(colour: string, background: string, alpha: number): string {
  const [fr, fg, fb] = rgb(colour);
  const [br, bg, bb] = rgb(background);
  const blend = (f: number, b: number) => Math.round(f * alpha + b * (1 - alpha));
  return `#${[blend(fr, br), blend(fg, bg), blend(fb, bb)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function colourTokens(mode: Mode): string[] {
  return Object.entries(tokens[mode])
    .filter(([, value]) => value.startsWith('#'))
    .map(([name]) => name)
    .sort();
}
