import { describe, expect, it } from 'vitest';
import { AA, colourTokens, contrast, MODES, over, tokens } from './designSystem.support';

/** See designSystem.support.ts for what this suite is for. */

describe('the two themes', () => {
  it('define the same colours', () => {
    // `radius` is the only non-colour in the file and it is mode-independent,
    // so the comparison is over colours alone.
    expect(colourTokens('light')).toEqual(colourTokens('dark'));
  });

  // Four entries are not colours: the corner radius, the lightness and chroma
  // ceiling `storedColor` clamps a database colour to, and the filter that
  // flips the calendar's date-picker indicator. Listing them means a fifth
  // arrives as a failure rather than as a silently skipped token.
  const NON_COLOUR = ['radius', 'chip-l', 'chip-c', 'calendar-indicator-filter'];

  it.each(MODES)('%s resolves every colour to sRGB for the phone', (mode) => {
    for (const [name, value] of Object.entries(tokens[mode])) {
      if (NON_COLOUR.includes(name)) continue;
      // React Native reads this file and understands neither oklch nor var().
      expect(value, `${mode}.${name}`).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it.each(MODES)('%s carries no non-colour beyond the known ones', (mode) => {
    // `radius` is light-only — it is mode-independent and written once — so
    // this is a subset check rather than an equality one.
    const unexpected = Object.entries(tokens[mode])
      .filter(([name, value]) => !value.startsWith('#') && !NON_COLOUR.includes(name))
      .map(([name]) => name);
    expect(unexpected).toEqual([]);
  });
});

/** Foreground/background pairs the interface actually puts together. */
const TEXT_PAIRS: Array<[string, string]> = [
  ['foreground', 'background'],
  // The label on a segmented control's track. It is the pairing that decides
  // how dark --surface-sunken is allowed to be in light mode; at oklch(0.93)
  // it measured 4.41:1 and the whole control had to be redrawn around the
  // number rather than the other way round.
  ['muted-foreground', 'surface-sunken'],
  ['foreground', 'surface-sunken'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['accent-foreground', 'accent'],
  ['muted-foreground', 'muted'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['destructive-foreground', 'destructive'],
  // Labels on a solid signal fill: a filled tile, the Display tab swatch.
  ['success-foreground', 'success'],
  ['warning-foreground', 'warning'],
  ['error-foreground', 'error'],
  ['info-foreground', 'info'],
  ['brand-surface-foreground', 'brand-surface'],
];

describe.each(MODES)('%s: text meets AA', (mode) => {
  it.each(TEXT_PAIRS)('%s on %s', (foreground, background) => {
    expect(contrast(tokens[mode][foreground], tokens[mode][background])).toBeGreaterThanOrEqual(AA);
  });
});

/** Severity, and the eleven categorical hues an event or a trip type uses. */
const SIGNAL_TOKENS = ['success', 'warning', 'error', 'info'];

describe.each(MODES)('%s: signal colours are legible as text', (mode) => {
  const categorical = colourTokens(mode).filter((name) => name.startsWith('event-'));

  it.each([...SIGNAL_TOKENS, ...categorical])('%s on the page and on a card', (name) => {
    expect(contrast(tokens[mode][name], tokens[mode].background)).toBeGreaterThanOrEqual(AA);
    expect(contrast(tokens[mode][name], tokens[mode].card)).toBeGreaterThanOrEqual(AA);
  });

  // `Badge` washes a signal colour behind its own text at 12%, so the text is
  // not read against the card but against the wash.
  it.each(SIGNAL_TOKENS)('%s chip keeps its text readable over its own 12% wash', (name) => {
    const chip = over(tokens[mode][name], tokens[mode].card, 0.12);
    expect(contrast(tokens[mode][name], chip)).toBeGreaterThanOrEqual(AA);
  });
});
