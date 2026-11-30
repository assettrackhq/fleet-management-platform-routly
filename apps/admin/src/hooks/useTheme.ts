import type { ResolvedTheme, ThemeMode } from '@routly/ui';
import { createContext, useContext } from 'react';

/**
 * Light or dark, and nothing else.
 *
 * The context stays per-app: the product's value carries the brand palette
 * axis and this one does not. The mode itself — the types, the storage key,
 * reading and applying it — lives in `@routly/ui`.
 */
export interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemeMode) => void;
}

export type { ResolvedTheme, ThemeMode };

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return context;
}
