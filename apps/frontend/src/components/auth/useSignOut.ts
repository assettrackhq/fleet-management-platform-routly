import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';

/** Sign out, and say so when it did not happen: the session is still open. */
export function useSignOut() {
  const { t } = useTranslation();
  const { logout } = useAuth();

  return useCallback(() => {
    logout().catch(() => toast.error(t('auth.signOutFailed')));
  }, [logout, t]);
}
