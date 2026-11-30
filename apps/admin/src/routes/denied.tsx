import { Button, ErrorState } from '@routly/ui';
import { createFileRoute, Navigate } from '@tanstack/react-router';
import { useAuth } from '@/hooks/useAuth';

export const Route = createFileRoute('/denied')({
  component: DeniedPage,
});

function DeniedPage() {
  const { isAuthenticated, isLoading, logout } = useAuth();

  // Signed out — by the button below or by opening the URL cold — this page
  // has nothing to say; the sign-in screen does.
  if (!isLoading && !isAuthenticated) {
    return <Navigate to="/" />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <ErrorState
          title="Access denied"
          message="You do not have permission to access the admin panel."
          action={
            <Button variant="outline" onClick={() => logout()}>
              Log out
            </Button>
          }
        />
      </div>
    </div>
  );
}
