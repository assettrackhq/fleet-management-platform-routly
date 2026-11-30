import type { CSSProperties } from 'react';

/**
 * Drawing something in a colour that came out of the database.
 *
 * An operator picks a colour, and nothing stops them picking `#eab308`. That is
 * Tailwind's `yellow-500`, it measures 1.92:1 on a card, and a chip that used
 * the hue as both its text and its own background left the label in the DOM
 * and off the screen.
 *
 * The hue is theirs; the lightness and the chroma ceiling are the product's.
 * `oklch(from … )` re-states their colour at `--chip-l`, and `min(c, …)` caps
 * how saturated it may get — both tokens carry a value per mode, so one call
 * covers light and dark. The ceiling is the highest chroma that still clears
 * 4.5:1 at every hue on the card; see the note in `@routly/tokens`.
 */

/** `#rrggbb` or `#rgb`. Anything else is not a colour we will paint with. */
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * The same correction for a mark that carries no text of its own — an icon on a
 * tinted tile. WCAG holds a graphic to 3:1 rather than 4.5:1, so this is the
 * looser case of the same problem, and it is the same fix.
 */
export function storedColorMark(color: string | null | undefined): CSSProperties | undefined {
  if (!color || !HEX.test(color)) return undefined;
  return { color: `oklch(from ${color} var(--chip-l) min(c, var(--chip-c)) h)` };
}
