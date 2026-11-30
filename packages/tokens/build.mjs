// ABOUTME: Emits tokens.json from tokens.css so the phone gets the same palette as the web.
// ABOUTME: React Native reads neither CSS custom properties nor oklch, so both are resolved here.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/**
 * OKLCH to sRGB hex.
 *
 * The web keeps the tokens in OKLCH because that is where they were measured
 * for contrast. React Native has no such colour space, so the values are
 * converted once, here, rather than being maintained twice by hand — which is
 * how the two got out of step in the first place.
 *
 * Out-of-gamut colours are clamped per channel. Every token in this palette is
 * inside sRGB, so the clamp is a guard rather than a rounding step.
 */
function oklchToHex(l, c, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);

  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];

  const channel = (x) => {
    const clamped = Math.min(1, Math.max(0, x));
    const srgb = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, srgb)) * 255)
      .toString(16)
      .padStart(2, '0');
  };

  return `#${lin.map(channel).join('')}`;
}

const css = readFileSync(join(here, 'tokens.css'), 'utf8');

/** `:root { … }` is the light theme and `.dark { … }` is the dark one. */
function block(selector) {
  const match = css.match(new RegExp(`${selector}\\s*\\{([\\s\\S]*?)\\n\\}`));
  if (!match) throw new Error(`no ${selector} block in tokens.css`);
  const out = {};
  for (const [, name, value] of match[1].matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) {
    const oklch = value.trim().match(/^oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)\)$/);
    // Anything that is not a plain colour — radii, filters — is passed through
    // untouched. The phone can decide what to do with it.
    out[name] = oklch
      ? oklchToHex(Number(oklch[1]), Number(oklch[2]), Number(oklch[3]))
      : value.trim();
  }
  return out;
}

const tokens = { light: block(':root'), dark: block('\\.dark') };

const out = `${JSON.stringify(tokens, null, 2)}\n`;
const target = join(here, 'tokens.json');

if (process.argv.includes('--check')) {
  // The freshness guard `pnpm test` runs: the committed json must be exactly
  // what this script would write, so a token edited in the CSS without
  // rebuilding fails instead of shipping the phone a stale palette.
  if (readFileSync(target, 'utf8') !== out) {
    console.error(
      'tokens.json is stale: run `node build.mjs` in packages/tokens and commit the result.'
    );
    process.exit(1);
  }
} else {
  writeFileSync(target, out);
}
