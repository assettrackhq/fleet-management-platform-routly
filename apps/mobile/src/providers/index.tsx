import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './AuthProvider';
import { QueryProvider } from './QueryProvider';
import { ThemeProvider } from './ThemeProvider';

export { useAuth } from './AuthProvider';
export { useTheme } from './ThemeProvider';

interface AppProvidersProps {
  children: ReactNode;
}

/**
 * The sheet provider sits inside the theme so a sheet can read the colour
 * scheme, and inside the gesture root because that is what carries the pan it
 * is dismissed with.
 */
export function AppProviders({ children }: AppProvidersProps) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryProvider>
          <ThemeProvider>
            <BottomSheetModalProvider>
              <AuthProvider>{children}</AuthProvider>
            </BottomSheetModalProvider>
          </ThemeProvider>
        </QueryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
