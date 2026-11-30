import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type CreateApiKeyInput, createApiKey, getApiKeys, revokeApiKey } from '@/lib/api';

const apiKeyKeys = {
  all: ['api-keys'] as const,
  list: () => [...apiKeyKeys.all, 'list'] as const,
};

/**
 * The organisation's machine credentials.
 *
 * Short stale time on purpose: the list carries "last used", which is the
 * column somebody is watching when they are deciding whether a key is still
 * doing anything before they revoke it.
 */
export function useApiKeys() {
  return useQuery({
    queryKey: apiKeyKeys.list(),
    queryFn: getApiKeys,
    staleTime: 15 * 1000,
  });
}

export function useCreateApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateApiKeyInput) => createApiKey(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: apiKeyKeys.list() }),
  });
}

export function useRevokeApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => revokeApiKey(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: apiKeyKeys.list() }),
  });
}
