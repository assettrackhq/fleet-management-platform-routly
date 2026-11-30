import { Navigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import { LoadingScreen, LoginView } from '@/app/components';
import { useAuth } from '@/hooks/useAuth';

/**
 * `/login`: the sign-in page on its own URL, which is where the OAuth provider
 * sends a signed-out person an AI agent is trying to connect.
 *
 * In that case the URL carries the provider's signed query (`sig`), the auth
 * client posts it along with the sign-in (`oauthProviderClient`), and the
 * server answers with where to continue — the consent page or the agent — and
 * the client follows it. So a signed query keeps this page on screen after
 * sign-in rather than racing that redirect to the dashboard. Without one, a
 * person who is already signed in has nothing to do here.
 */
export default function LoginPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const inAuthorizationFlow = useMemo(
    () => new URLSearchParams(window.location.search).has('sig'),
    []
  );

  if (isLoading) return <LoadingScreen />;
  if (isAuthenticated && !inAuthorizationFlow) return <Navigate to="/dashboard" />;
  return <LoginView />;
}
