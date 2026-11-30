import { RoutlyApiError } from '@routly/sdk';
import { Button, ErrorState, LoadingState, PageBody, PageShell } from '@routly/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { LoginScreen } from '@/components/auth/LoginScreen';
import { useAuth } from '@/hooks/useAuth';
import { request, sdk, setTokenGetter } from '@/lib/api';
import { Sidebar } from './Sidebar';

interface AppLayoutProps {
  children: React.ReactNode;
}

/**
 * The console's chrome: the rail, the bar above the page, and the page frame
 * every screen sits in.
 *
 * `PageShell`/`PageBody` are the product's, from `@routly/ui`, so padding and
 * the space between sections are decided in one place for both applications —
 * the console must not put `p-6` here and `space-y-6` inside each page, half
 * again what the same screen takes in the product. They live in the layout
 * rather than in each page because a page's early return — the spinner, the
 * failure card — has to sit in the frame too.
 *
 * The role enforcement here is the second check, not the first: the router
 * refuses non-super-admins in `_authenticated.tsx` before this renders.
 */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PageShell>
            <PageBody>{children}</PageBody>
          </PageShell>
        </div>
      </div>
    </div>
  );
}

/** A state that owns the whole window, before there is a rail to sit beside. */
function FullPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

export function AppLayout({ children }: AppLayoutProps) {
  const { isAuthenticated, isLoading, getAccessToken, logout } = useAuth();
  const [tokenReady, setTokenReady] = useState(false);

  // Set up token getter for API calls
  useEffect(() => {
    setTokenGetter(async () => {
      try {
        return await getAccessToken();
      } catch {
        return '';
      }
    });
    setTokenReady(true);
  }, [getAccessToken]);

  const {
    data: profile,
    isLoading: isProfileLoading,
    error: profileError,
    refetch,
  } = useQuery({
    queryKey: ['me'],
    queryFn: () => request(sdk.GET('/v1/users/me')),
    enabled: isAuthenticated && tokenReady,
    retry: false,
  });

  if (isLoading || (isAuthenticated && (!tokenReady || isProfileLoading))) {
    return <LoadingState label="Checking your access" className="min-h-screen bg-background" />;
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  if (profileError) {
    const message =
      profileError instanceof RoutlyApiError
        ? profileError.message
        : 'Failed to verify admin access';
    return (
      <FullPage>
        <ErrorState
          title="Access check failed"
          message={message}
          action={
            <div className="flex gap-2">
              <Button onClick={() => refetch()}>Try again</Button>
              <Button variant="outline" onClick={() => logout()}>
                Log out
              </Button>
            </div>
          }
        />
      </FullPage>
    );
  }

  if (profile?.role !== 'SUPER_ADMIN') {
    return (
      <FullPage>
        <ErrorState
          title="Access denied"
          message="You do not have permission to access the admin panel."
          action={
            <Button variant="outline" onClick={() => logout()}>
              Log out
            </Button>
          }
        />
      </FullPage>
    );
  }

  return <Shell>{children}</Shell>;
}
