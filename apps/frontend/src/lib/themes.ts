/**
 * The palettes a person can pick, and the swatches that represent them.
 *
 * The colours below are only for the picker's preview dots. The palette that
 * actually renders lives in `@routly/tokens/themes.css`, keyed on the same
 * `id`; these are stated here so the picker can draw itself without the browser having to
 * resolve a custom property that only applies once a theme is selected.
 *
 * Keep the two in step — a swatch that lies about the palette is worse than no
 * swatch. `__tests__/themes.test.ts` checks that every id here has a rule
 * there, which is the half a test can catch.
 */

export interface ThemeOption {
  id: string;
  title: string;
  /** What the palette is for, in the picker. */
  hint: string;
  /** Preview swatch, light mode. */
  swatchLight: string;
  /** Preview swatch, dark mode. */
  swatchDark: string;
}

/** The base tokens, with no `data-theme` attribute set. */
export const DEFAULT_THEME_ID = 'default';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: DEFAULT_THEME_ID,
    title: 'Routly green',
    hint: 'The product’s own colours',
    swatchLight: 'oklch(0.54 0.22 260)',
    swatchDark: 'oklch(0.68 0.16 258)',
  },
  {
    id: 'ocean',
    title: 'Ocean',
    hint: 'Cool blue',
    swatchLight: 'oklch(0.54 0.218 245)',
    swatchDark: 'oklch(0.68 0.16 245)',
  },
  {
    id: 'indigo',
    title: 'Indigo',
    hint: 'Violet, a little softer',
    swatchLight: 'oklch(0.54 0.218 285)',
    swatchDark: 'oklch(0.68 0.16 285)',
  },
  {
    id: 'amber',
    title: 'Amber',
    hint: 'Warm and high-contrast',
    swatchLight: 'oklch(0.54 0.218 70)',
    swatchDark: 'oklch(0.68 0.16 70)',
  },
  {
    id: 'crimson',
    title: 'Crimson',
    hint: 'Red brand, semantic red untouched',
    swatchLight: 'oklch(0.54 0.228 20)',
    swatchDark: 'oklch(0.68 0.167 20)',
  },
  {
    id: 'slate',
    title: 'Slate',
    hint: 'Near-neutral, lets the data carry the colour',
    swatchLight: 'oklch(0.54 0.038 250)',
    swatchDark: 'oklch(0.68 0.028 250)',
  },
];

export const THEME_IDS = THEME_OPTIONS.map((option) => option.id);

export function isThemeId(value: unknown): value is string {
  return typeof value === 'string' && THEME_IDS.includes(value);
}
