import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import i18n from '@/i18n';
import { authClient } from '@/lib/auth-client';
import { oauthKeys } from '@/lib/queryKeys';

/**
 * What the consent page needs from the authorization request.
 *
 * Read from `window.location.search` as the provider wrote it, not through the
 * router: the query is signed, and the auth client sends it back verbatim
 * (`oauthProviderClient` in @routly/auth) for the server to resume the flow.
 */
export function useAuthorizationRequest() {
  return useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const scope = params.get('scope') ?? '';
    return {
      clientId: params.get('client_id'),
      redirectUri: params.get('redirect_uri'),
      scopes: [...new Set(scope.split(' ').filter(Boolean))],
      signed: params.has('sig'),
    };
  }, []);
}

export interface PublicClient {
  name: string | null;
  uri: string | null;
  icon: string | null;
}

/** The client's name, home page and logo, from its metadata document. */
export function usePublicClient(clientId: string | null) {
  return useQuery({
    queryKey: oauthKeys.publicClient(clientId),
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<PublicClient> => {
      const { data, error } = await authClient.oauth2.publicClient({
        query: { client_id: clientId ?? '' },
      });
      if (error || !data) throw new Error(error?.message || i18n.t('oauth.consent.loadFailed'));
      return {
        name: data.client_name ?? null,
        uri: data.client_uri ?? null,
        icon: data.logo_uri ?? null,
      };
    },
  });
}

/**
 * Allow or deny. Either way the server answers with where to send the
 * browser: the client's redirect URI with a code, or with `access_denied`.
 */
export function useConsentDecision() {
  return useMutation({
    mutationFn: async (accept: boolean) => {
      const { data, error } = await authClient.oauth2.consent({ accept });
      if (error) throw new Error(error.message || i18n.t('oauth.consent.failed'));
      const url = (data as { url?: unknown } | null)?.url;
      if (typeof url === 'string') window.location.assign(url);
    },
  });
}
