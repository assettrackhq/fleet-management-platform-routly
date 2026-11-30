import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/providers';

/**
 * The sign-in stack.
 *
 * It does not redirect straight into the app: that would make the login screen
 * unreachable, and every build would ship signed in as whoever the device had
 * cached. Someone already signed in skips it; everyone else lands on the form.
 */
export default function AuthLayout() {
  const { isAuthenticated, isLoading } = useAuth();

  if (!isLoading && isAuthenticated) {
    return <Redirect href="/(app)/live" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
