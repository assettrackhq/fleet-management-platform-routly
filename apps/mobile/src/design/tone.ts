import type { Palette } from './colors';

/**
 * How urgent a row is, and what that looks like.
 *
 * The same four steps were written out three times: an event card mapping
 * `critical | warning | neutral` to a pair of Tailwind classes and a hex, a
 * notification card mapping `CRITICAL | WARNING | INFO` to the same pair, and
 * a severity table holding the hexes for both. Three vocabularies for one
 * idea, so a colour changed in one place and not the others — which is exactly
 * how `neutral` and `INFO` ended up different greys for the same "nothing is
 * wrong".
 *
 * One vocabulary here, and the two callers translate their own words into it.
 * `@routly/shared` owns the fleet's status colours; this owns the tone of a
 * row, which is a different question with a different answer.
 */

export type Tone = 'critical' | 'warning' | 'success' | 'info' | 'neutral';

export interface ToneStyle {
  /** The tinted square a row's glyph sits in. */
  surface: string;
  /** The glyph, as a palette entry — Ionicons takes a colour, not a class. */
  icon: keyof Palette;
}

/**
 * FleetSight's tint: the signal colour washed in behind its own glyph, ten per
 * cent in light and fifteen in dark, where a thinner wash disappears into the
 * card. A translucent tint sits on whatever surface the tile happens to be on,
 * and the glyph is the signal colour measured for that card, so both themes
 * hold their contrast from one definition — the way `Badge` does.
 */
const TONES: Record<Tone, ToneStyle> = {
  critical: {
    surface: 'bg-danger-600/10 dark:bg-danger-400/15',
    icon: 'danger',
  },
  warning: {
    surface: 'bg-warning-600/10 dark:bg-warning-400/15',
    icon: 'warning',
  },
  success: {
    surface: 'bg-success-600/10 dark:bg-success-400/15',
    icon: 'success',
  },
  info: {
    surface: 'bg-primary-600/10 dark:bg-primary-400/15',
    icon: 'accent',
  },
  neutral: {
    surface: 'bg-surface-100 dark:bg-surface-800',
    icon: 'textSecondary',
  },
};

/** Anything unrecognised is neutral rather than absent, so a row still draws. */
export const toneStyle = (tone: string | undefined): ToneStyle =>
  TONES[(tone ?? '').toLowerCase() as Tone] ?? TONES.neutral;
