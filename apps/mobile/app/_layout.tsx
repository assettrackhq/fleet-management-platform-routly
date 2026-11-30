import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';
// First, and before the providers: see the file for why the order matters.
import '@/mocks/boot';
import { OfflineBanner } from '@/components/ui';
import { stackScreenOptions } from '@/design/stack';
import { AppProviders, useTheme } from '@/providers';
// Initialises i18next before the first render, so no screen flashes a key.
import '@/i18n';
import '@/global.css';

/**
 * One warning, silenced by name.
 *
 * CARTO's basemap styles declare a dashed line with a single-element
 * dasharray, which MapLibre reports as it parses — repeatedly, on every style
 * load. It is a fact about someone else's stylesheet, nothing here can fix it,
 * and left alone it covers the tab bar with a red box for the whole of a
 * development session. Matched on its exact prefix so nothing else is caught
 * with it.
 */
LogBox.ignoreLogs(['MapLibre warning [event]:ParseStyle']);

/**
 * The splash stays up until this file's first render and then crossfades into
 * `BootScreen`, which draws the same mark on the same plate at the same size.
 * A cut would show the seam; a fade over a quarter of a second does not, and
 * the mark is in both frames either way.
 */
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 260, fade: true });

function RootLayoutNav() {
  const { colorScheme, isDark } = useTheme();

  return (
    <>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      {/* Over every screen, including sign-in: a refused password and a dead
          connection look the same to whoever is typing. */}
      <OfflineBanner />
      {/* Painted, like every other stack in the app. Left on the system
          default this one came up white, so dismissing the near-black launch
          image flashed a white screen before the first dark one arrived. */}
      <Stack screenOptions={stackScreenOptions(isDark)}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(app)" />
        <Stack.Screen name="(auth)" />
      </Stack>
    </>
  );
}

/**
 * What expo-router shows instead of a blank screen when a render throws.
 *
 * Exported here it covers everything; the tab layout exports it again so one
 * broken screen does not take the other three down with it.
 */
export { ErrorScreen as ErrorBoundary } from '@/components/ui';

/**
 * The app shell.
 *
 * There was a `useFonts({})` here holding the splash screen open for a font map
 * that was empty, and a Tailwind config naming Inter — a face the bundle never
 * carried. The app uses the platform's own type, which is what it always
 * actually rendered.
 *
 * Nothing hides the splash here any more. This component's own mount effect
 * fires as soon as the providers and the navigator have committed, which is
 * before the navigator has a screen in it — so the launch image was taken away
 * over an empty white window, and the first thing anybody saw after the mark
 * was a flash of blank page. `app/index.tsx` hides it once it has rendered.
 */
export default function RootLayout() {
  return (
    <AppProviders>
      <RootLayoutNav />
    </AppProviders>
  );
}
