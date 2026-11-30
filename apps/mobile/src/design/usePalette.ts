import { useTheme } from '@/providers';
import { type Palette, paletteFor } from './colors';

/** The colour values for the appearance on screen. See `colors.ts`. */
export function usePalette(): Palette {
  const { isDark } = useTheme();
  return paletteFor(isDark);
}
