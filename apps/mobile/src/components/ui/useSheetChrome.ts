import { useMemo } from 'react';
import { usePalette } from '@/design/usePalette';

/**
 * How a bottom sheet is painted.
 *
 * `@gorhom/bottom-sheet` takes its background and grabber as style objects
 * rather than class names, so every sheet in the app was building the same two
 * objects out of the same four hexes. One of them would eventually have been
 * changed alone.
 *
 * A sheet is a card that floats: the card's colour, the sheet's 20-point top
 * corners and the same hairline along its top edge that every card draws, so
 * in dark mode — where a shadow is black on black — it still has an edge
 * against the map.
 */
export function useSheetChrome() {
  const palette = usePalette();

  return useMemo(
    () => ({
      background: {
        backgroundColor: palette.card,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: palette.hairline,
      },
      handle: { backgroundColor: palette.grabber, width: 36 },
    }),
    [palette]
  );
}
