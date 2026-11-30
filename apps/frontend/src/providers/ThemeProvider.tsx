import { applyThemeClass, readStoredTheme, THEME_STORAGE_KEY } from '@routly/ui';
import { useEffect, useMemo, useState } from 'react';
import {
  type ResolvedTheme,
  ThemeContext,
  type ThemeContextValue,
  type ThemeMode,
} from '@/hooks/useTheme';
import { DEFAULT_THEME_ID, isThemeId } from '@/lib/themes';

const PALETTE_STORAGE_KEY = 'routly-palette';

function readStoredPalette(): string {
  if (typeof window === 'undefined') return DEFAULT_THEME_ID;
  try {
    const stored = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    return isThemeId(stored) ? stored : DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

/**
 * The default palette is the absence of the attribute, not a value of it —
 * `@routly/tokens/themes.css` defines no rule for it on purpose, so the base
 * tokens apply untouched and cannot drift from an override that restates them.
 */
function applyPalette(palette: string) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (palette === DEFAULT_THEME_ID) {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', palette);
  }
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(theme: ThemeMode): ResolvedTheme {
  return theme === 'system' ? getSystemTheme() : theme;
}

function readInitialResolvedTheme(): ResolvedTheme {
  if (typeof document === 'undefined') return 'dark';
  const root = document.documentElement;
  if (root.classList.contains('dark')) return 'dark';
  if (root.classList.contains('light')) return 'light';
  return resolveTheme(readStoredTheme('light'));
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme('light'));
  const [palette, setPaletteState] = useState<string>(() => readStoredPalette());
  /**
   * What the OS is asking for, which is the only part of this that is genuinely
   * external state. `resolvedTheme` is not state as well, kept in step by an
   * effect: a render with the new `theme` and the old resolved value would reach
   * the tree before the effect corrected it. It is a derivation of two values we
   * already hold, so it is derived.
   */
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    typeof window === 'undefined' ? readInitialResolvedTheme() : getSystemTheme()
  );
  const resolvedTheme: ResolvedTheme = theme === 'system' ? systemTheme : theme;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setSystemTheme(media.matches ? 'dark' : 'light');
    handler();
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  // The class on <html> and the stored preference are real side effects and
  // stay in one; only the derivation moved out.
  useEffect(() => {
    applyThemeClass(resolvedTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors (private mode / blocked storage)
    }
  }, [resolvedTheme, theme]);

  useEffect(() => {
    applyPalette(palette);
    try {
      window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    } catch {
      // Ignore storage write errors (private mode / blocked storage)
    }
  }, [palette]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme: setThemeState,
      palette,
      setPalette: setPaletteState,
    }),
    [theme, resolvedTheme, palette]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
