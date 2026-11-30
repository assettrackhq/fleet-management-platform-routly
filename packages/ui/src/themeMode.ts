/**
 * The light/dark core both web surfaces share.
 *
 * The product carries a second axis — the brand palette a customer picks — and
 * the console deliberately does not. The mode is kept because it is read at the
 * time of day someone is on call. Each app keeps its own context (the shapes
 * differ by that palette axis) but reads and applies the mode through here.
 */
export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/** The key the product uses, so the two read the same preference per origin. */
export const THEME_STORAGE_KEY = 'routly-theme';

export function readStoredTheme(fallback: ThemeMode = 'dark'): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  } catch {
    // Private mode, or storage blocked. The fallback below is the answer.
  }
  return fallback;
}

/** `index.html` ships `class="dark"`, so the first paint is never unthemed. */
export function applyThemeClass(theme: ResolvedTheme): void {
  const root = window.document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(theme);
}
