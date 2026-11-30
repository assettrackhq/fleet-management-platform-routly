import { applyThemeClass, readStoredTheme, THEME_STORAGE_KEY } from '@routly/ui';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import {
  type ResolvedTheme,
  ThemeContext,
  type ThemeContextValue,
  type ThemeMode,
} from '@/hooks/useTheme';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => readStoredTheme('dark'));
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>('dark');
  const resolvedTheme: ResolvedTheme = theme === 'system' ? systemTheme : theme;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setSystemTheme(media.matches ? 'dark' : 'light');
    handler();
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    applyThemeClass(resolvedTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // A preference that cannot be stored still applies to this tab.
    }
  }, [resolvedTheme, theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
