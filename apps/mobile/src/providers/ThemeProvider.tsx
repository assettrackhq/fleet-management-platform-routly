import { colorScheme as nativewindColorScheme } from 'nativewind';
import { createContext, type ReactNode, useContext, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { useSettingsStore } from '@/stores/settingsStore';

type ColorScheme = 'light' | 'dark';

interface ThemeContextValue {
  colorScheme: ColorScheme;
  isDark: boolean;
  setTheme: (theme: 'system' | 'light' | 'dark') => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const systemColorScheme = useColorScheme();
  const { theme, setTheme, loadFromCache } = useSettingsStore();

  // What the user last chose, read from the device on mount.
  useEffect(() => {
    void loadFromCache();
  }, [loadFromCache]);

  /**
   * Tell NativeWind, which is the other half of the theme.
   *
   * This context drives everything that takes a colour as a value — the status
   * bar, the map style, the sheet chrome, every vector icon. Every `dark:`
   * class is driven by NativeWind instead, and NativeWind follows the *device*
   * until it is told otherwise. So choosing Dark in Settings turned the status
   * bar white and the map dark and left every surface, card and label in the
   * app light: a half-dark screen that neither setting explains.
   *
   * `system` is passed through rather than resolved, so NativeWind keeps
   * following the device itself and a change of device appearance does not
   * wait for this component to re-render.
   */
  useEffect(() => {
    nativewindColorScheme.set(theme);
  }, [theme]);

  // React Native 0.86 widened ColorSchemeName to include 'unspecified', which
  // this app has no rendering for. Anything that is not explicitly dark is
  // treated as light, which is what "no preference" means here.
  const colorScheme: ColorScheme =
    theme === 'system' ? (systemColorScheme === 'dark' ? 'dark' : 'light') : theme;

  const isDark = colorScheme === 'dark';

  const value: ThemeContextValue = {
    colorScheme,
    isDark,
    setTheme,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
