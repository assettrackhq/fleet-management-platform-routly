import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingState } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { setTokenGetter } from '@/lib/api';

/**
 * Initializes the API client with the auth provider's token getter.
 * Must be placed inside AuthProvider and QueryProvider.
 */
export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { getAccessToken, isLoading } = useAuth();
  const getTokenRef = useRef(getAccessToken);
  const tokenGetterSet = useRef(false);

  useEffect(() => {
    getTokenRef.current = getAccessToken;
  }, [getAccessToken]);

  useEffect(() => {
    if (tokenGetterSet.current) return;
    tokenGetterSet.current = true;

    setTokenGetter(async () => {
      try {
        return await getTokenRef.current();
      } catch (error) {
        console.warn('Failed to get access token:', error);
        return '';
      }
    });
  }, []);

  if (isLoading) {
    return <LoadingState label={t('common.loading')} className="min-h-screen" />;
  }

  return <>{children}</>;
}
