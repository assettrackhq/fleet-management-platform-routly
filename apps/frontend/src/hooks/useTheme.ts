import type { ResolvedTheme, ThemeMode } from '@routly/ui';
import { createContext, useContext } from 'react';

export type { ResolvedTheme, ThemeMode };

/**
 * Two independent axes: which palette, and whether it is light or dark.
 *
 * They are separate because they answer different questions — a customer picks
 * a brand once and forgets it, while a person flips light and dark by time of
 * day. Folding them into one value, as `brand-dark` strings, is what forces
 * every consumer to parse a name apart before it can ask anything.
 *
 * The mode half — the types, the storage key, reading and applying it — lives
 * in `@routly/ui` with the console's; only the palette axis is the product's
 * own.
 */
export interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemeMode) => void;
  /** Palette id from `lib/themes`; `default` means the base tokens. */
  palette: string;
  setPalette: (palette: string) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return context;
}
