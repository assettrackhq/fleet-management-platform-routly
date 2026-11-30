import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';
import type { CalculatorsProfile, ProfileList } from '@/lib/types';

/**
 * The calculator bundle a fleet is running.
 *
 * Read through `resolved`, not through the stored override: what an operator
 * needs to see is what the engine will actually use — the shipped defaults with
 * this organisation's changes already applied. The override on its own is a
 * diff against something invisible.
 */
export function useCalculators() {
  return useQuery({
    queryKey: ['calculators'],
    // Cast: the screens read the hand-written `CalculatorsProfile` (see lib/types).
    queryFn: () =>
      request(
        sdk.GET('/v1/analysis-profiles', { params: { query: { kind: 'calculators' } } })
      ) as unknown as Promise<ProfileList>,
    staleTime: 30 * 1000,
  });
}

export function useSaveCalculators() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      config: CalculatorsProfile
    ): Promise<
      paths['/v1/analysis-profiles']['put']['responses'][200]['content']['application/json']
    > =>
      request(
        sdk.PUT('/v1/analysis-profiles', {
          body: { kind: 'calculators', scope: 'ORGANIZATION', config },
        })
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calculators'] }),
  });
}
