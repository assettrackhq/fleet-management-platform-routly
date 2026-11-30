import { useMemo } from 'react';

/**
 * The grabber and the padding above the header, which the sheet's smallest
 * stop has to clear on top of the header itself.
 */
const GRABBER = 28;

/** Half, and all but a strip of map. The first stop is measured, not guessed. */
const OPEN_FRACTIONS = [0.62, 0.92];

/**
 * What the window is assumed to be before it has said.
 *
 * `useWindowDimensions` answers zero on the first paint of the web target,
 * which made all three stops zero — and a sheet whose stops are all zero is an
 * invariant violation inside `@gorhom/bottom-sheet`, so the whole app came
 * down before anything rendered. A sheet briefly sized for a phone and
 * corrected on the next frame is the harmless version of being wrong here.
 */
const ASSUMED_HEIGHT = 812;

/**
 * The fleet sheet's stops, all three in points, so the one the map is told
 * about is the one the sheet is actually at — two lists of the same numbers had
 * to be kept in step.
 */
export function useSheetDetents(headerHeight: number, windowHeight: number): number[] {
  return useMemo(() => {
    const height = windowHeight > 0 ? windowHeight : ASSUMED_HEIGHT;
    const peek = headerHeight > 0 ? headerHeight + GRABBER : height * 0.3;
    return [
      // Capped, because a header that has grown with the reader's text size
      // would otherwise make the smallest stop most of the screen.
      Math.round(Math.min(peek, height * 0.45)),
      ...OPEN_FRACTIONS.map((fraction) => Math.round(height * fraction)),
    ];
  }, [headerHeight, windowHeight]);
}
