import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getConnectedApps, revokeConnectedApp } from '@/lib/api/connectedApps';

const connectedAppKeys = {
  all: ['users', 'me', 'connected-apps'] as const,
};

/** The OAuth apps this person has let act for them. */
export function useConnectedApps() {
  return useQuery({
    queryKey: connectedAppKeys.all,
    queryFn: getConnectedApps,
    staleTime: 30 * 1000,
  });
}

/** Ends one grant; the app's tokens stop working at once. */
export function useRevokeConnectedApp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: revokeConnectedApp,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: connectedAppKeys.all });
    },
  });
}
