import { describe, expect, it } from 'vitest';
import { baseCss, luminance, MODES, rgb, tokens } from './designSystem.support';

describe('touch targets', () => {
  // The floor is applied once, under `pointer: coarse`, rather than per
  // component — the per-component version existed for months and was used zero
  // times. Deleting the block is silent on a desktop and breaks every phone.
  const coarseBlocks = baseCss.split('@media (pointer: coarse)').slice(1);

  it('base.css still grows controls to 44px where a finger is the input', () => {
    const floor = coarseBlocks.find((block) => block.includes('min-height: 44px'));
    expect(floor, 'no @media (pointer: coarse) block sets min-height: 44px').toBeDefined();
    expect(floor).toContain('min-width: 44px');
    for (const selector of ['button', "[role='button']", 'select', 'summary']) {
      expect(floor).toContain(selector);
    }
  });

  it('keeps text inputs at 44px and at a size iOS will not zoom into', () => {
    const inputs = coarseBlocks.find((block) => block.includes('textarea'));
    expect(inputs).toContain('min-height: 44px');
    expect(inputs).toMatch(/font-size:\s*(16px|1rem)/);
  });
});

/**
 * The one thing a segmented control depends on, in both modes.
 *
 * The shape is a track cut into the page with the chosen option raised out of
 * it. That reads as a choice only while the raised thing is LIGHTER than what
 * it sits on, and the app had already shipped three attempts at it that were
 * not: `--background` on `--secondary` is 0.02 apart in light and inverted in
 * dark, which is why the dashboard's toggle looked like one flat strip in one
 * theme and like a dent in the other. Looking at it in the theme you happen to
 * be developing in does not catch that; this does.
 */
describe.each(MODES)('%s: the sunken surface holds its shape', (mode) => {
  it('sits below the page, so a track reads as cut into it', () => {
    expect(luminance(tokens[mode]['surface-sunken'])).toBeLessThan(
      luminance(tokens[mode].background)
    );
  });

  it('sits below the card, so the chosen option reads as lifted out of it', () => {
    expect(luminance(tokens[mode]['surface-sunken'])).toBeLessThan(luminance(tokens[mode].card));
  });
});

/**
 * Every surface the interface is drawn ON, as opposed to drawn WITH.
 *
 * The palette before last tinted all of these towards the brand, and a green
 * ground under a green "moving" chip is a ground that eats its own signal. The
 * replacement set them to chroma exactly 0, which fixed that and left light
 * mode reading as dirty white — a flat neutral grey next to a pure white card
 * looks like white that has aged, not like a tone somebody chose.
 *
 * So the rule is no longer "no hue"; it is "a trace of hue, on the cool side,
 * never the brand's". Both halves are measured here, because the failure mode
 * is gradual: a token nudged a few points warmer or a few points more saturated
 * looks fine on its own and puts the hum back when there are nine of them on
 * screen.
 */
const GROUNDS = [
  'background',
  'card',
  'popover',
  'muted',
  'secondary',
  'surface-sunken',
  'sidebar',
  'table-header-bg',
  'table-row-hover',
  'border',
  'sidebar-border',
];

/** Out of 255. The widest ground in the palette measures 7; dark measures 0. */
const TINT_CEILING = 8;

describe.each(MODES)('%s: the grounds carry a trace of hue at most', (mode) => {
  it.each(GROUNDS)('%s stays within a trace of neutral', (name) => {
    const [r, g, b] = rgb(tokens[mode][name]);
    expect(
      Math.max(r, g, b) - Math.min(r, g, b),
      `${mode} ${name} is too saturated`
    ).toBeLessThanOrEqual(TINT_CEILING);
  });

  it.each(GROUNDS)('%s leans cool, never towards the brand', (name) => {
    const [r, g, b] = rgb(tokens[mode][name]);
    // Blue at or above red, green at or below blue: the cool quadrant, or dead
    // neutral. A green or amber cast fails on one of the two.
    expect(b, `${mode} ${name} is warm`).toBeGreaterThanOrEqual(r);
    expect(g, `${mode} ${name} is green-cast`).toBeLessThanOrEqual(b);
  });
});
