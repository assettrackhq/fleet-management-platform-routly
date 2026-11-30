import { Redirect } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { BootScreen } from '@/components/ui';
import { useAuth } from '@/providers';

/**
 * The first frame: wait for the stored session to be checked, then send the
 * viewer to the fleet or to the sign-in form. Redirecting before the check
 * lands would flash the login screen at someone who is already signed in.
 */
export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();

  // After this route's first commit, so the launch image is only taken away
  // once there is something underneath it. The root layout's own mount is too
  // early: it happens while the navigator is still empty.
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  if (isLoading) {
    return <BootScreen />;
  }

  return <Redirect href={isAuthenticated ? '/(app)/live' : '/(auth)/login'} />;
}
