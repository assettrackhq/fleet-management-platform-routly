import { Button, ErrorState, Spinner } from '@routly/ui';
import { createFileRoute, Navigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { LoginScreen } from '@/components/auth/LoginScreen';
import { useAuth } from '@/hooks/useAuth';

/**
 * The gate: waiting for the session, failing to get one, or moving on.
 *
 * This is the first screen anyone sees, so it must not be the least like the
 * product — a raw `text-red-500` heading, a `bg-primary text-black` button
 * built out of utility classes instead of the shared one, or a spinning icon
 * where the product turns a ring. Black text on the brand green would also stay
 * black whatever the theme did around it.
 */

export const Route = createFileRoute('/')({
  component: IndexPage,
});

/** Long enough that a slow network is not mistaken for a stuck one. */
const SLOW_AFTER_MS = 10_000;

function IndexPage() {
  const { isAuthenticated, isLoading, error } = useAuth();
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    if (!isLoading) return;
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <ErrorState
          className="max-w-md"
          title="Could not check your session"
          message={error.message}
          action={<Button onClick={() => window.location.reload()}>Try again</Button>}
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <Spinner label="Checking your session" />
        {isSlow ? (
          <p className="text-sm text-muted-foreground">This is taking longer than it should.</p>
        ) : null}
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  return <Navigate to="/organizations" />;
}
