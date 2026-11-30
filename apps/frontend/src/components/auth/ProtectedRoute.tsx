import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LoginView } from '@/components/auth/LoginView';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';

interface ProtectedRouteProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export function ProtectedRoute({ children, fallback }: ProtectedRouteProps) {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label={t('common.checkingSession')} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <>{fallback ?? <LoginView />}</>;
  }

  return <>{children}</>;
}
