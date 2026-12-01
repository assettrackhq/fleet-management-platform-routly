/**
 * The colours that have to be values rather than classes.
 *
 * Most of the interface is styled with Tailwind classes and never names a
 * colour. These are the exceptions: props on native components — a switch's
 * track, a vector icon's fill, a map layer's paint, the sheet library's
 * background, the tab bar's tint — which take a string and know nothing about
 * class names.
 *
 * They are one palette per appearance, read through `usePalette()`, because a
 * value cannot answer to `dark:` the way a class does. The single-hex constants
 * this replaced were why every icon in the app was the same blue in both themes
 * and every chevron the same grey on a white card and on a near-black one.
 *
 * The values are FleetSight's, as the web app has them (`@routly/tokens`):
 * neutral greys with no hue at all, a near-black primary in light and a
 * near-white one in dark, a blue accent for the one thing that is a link, and
 * four signal colours measured for contrast against their own card. Anything
 * here must match `tailwind.config.js` — `apps/docs/docs/mobile/design.md`
 * says which shade each role takes.
 */

export interface Palette {
  /** What a screen sits on. surface-100 / surface-950. */
  page: string;
  /** A card or a sheet. white / surface-850. */
  card: string;
  /** A muted fill: a well, a chip at rest, a pressed row. surface-100 / surface-800. */
  fill: string;
  /** The single hairline every card and row divider draws. surface-200 / surface-750. */
  hairline: string;
  /** A control's outline, a step stronger than a hairline. surface-300 / surface-700. */
  control: string;
  text: string;
  textSecondary: string;
  /** Chevrons, placeholders and other furniture. */
  textFaint: string;
  /** The primary button: near-black in light, near-white in dark. */
  ink: string;
  /** Text and glyphs on `ink`. */
  onInk: string;
  /** Links, the selected tab, the one control that navigates. */
  accent: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  /** The sheet's grabber. */
  grabber: string;
  /** What a block that is still loading is filled with. */
  skeleton: string;
}

const LIGHT: Palette = {
  page: '#f2f2f2',
  card: '#ffffff',
  fill: '#f2f2f2',
  hairline: '#e5e5e5',
  control: '#d4d4d4',
  text: '#171717',
  textSecondary: '#606060',
  textFaint: '#a1a1a1',
  ink: '#171717',
  onInk: '#ffffff',
  accent: '#0063eb',
  success: '#006d23',
  warning: '#825200',
  danger: '#cd171e',
  info: '#1b69ad',
  grabber: '#d4d4d4',
  skeleton: '#e5e5e5',
};

const DARK: Palette = {
  page: '#0f0f0f',
  card: '#1a1a1a',
  fill: '#242424',
  hairline: '#303030',
  control: '#424242',
  text: '#f2f2f2',
  textSecondary: '#a1a1a1',
  textFaint: '#696969',
  ink: '#f2f2f2',
  onInk: '#171717',
  accent: '#5598f9',
  success: '#3cc96a',
  warning: '#fcb442',
  danger: '#ff534b',
  info: '#59aaf8',
  grabber: '#424242',
  skeleton: '#242424',
};

export const paletteFor = (isDark: boolean): Palette => (isDark ? DARK : LIGHT);

/** For a mark that sits on a coloured fill in either theme. */
export const WHITE = '#ffffff';
