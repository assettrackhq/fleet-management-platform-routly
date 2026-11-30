import { useQuery } from '@tanstack/react-query';
import { type AuthProviders, getAuthProviders } from '@/lib/api';
import { authProviderKeys } from '@/lib/queryKeys';

/**
 * The sign-in methods, asked once.
 *
 * It comes from environment variables and cannot change while the tab is
 * open, so it never goes stale. A deployment with no identity provider and no
 * reachable API falls back to password-only rather than to a blank page.
 */
const PASSWORD_ONLY: AuthProviders = { password: true, sso: { enabled: false } };

export function useAuthProviders() {
  const { data } = useQuery({
    queryKey: authProviderKeys.all,
    queryFn: getAuthProviders,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  return data ?? PASSWORD_ONLY;
}
