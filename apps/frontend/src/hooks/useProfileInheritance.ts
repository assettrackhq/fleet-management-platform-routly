import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type AnalysisProfileKind,
  deleteAnalysisProfile,
  getProfileInheritance,
  type ProfileTarget,
} from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';
import { analysisProfileKeys } from './useAnalysisProfiles';

const targetKey = (target: ProfileTarget) =>
  target.scope === 'GROUP'
    ? `group:${target.groupId}`
    : target.scope === 'VEHICLE'
      ? `vehicle:${target.vehicleId}`
      : 'organization';

/**
 * One rung of a profile with the source of every value (#115). Under the
 * analysis-profiles family, so any profile write reads it again.
 */
export function useProfileInheritance<TConfig>(
  kind: AnalysisProfileKind,
  target: ProfileTarget,
  enabled = true
) {
  return useQuery({
    queryKey: analysisProfileKeys.inheritance(kind, targetKey(target)),
    queryFn: () => getProfileInheritance<TConfig>(kind, target),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

/** Removes a rung's own layer; every view of the family is read again. */
export function useDeleteAnalysisProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAnalysisProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: analysisProfileKeys.all }),
  });
}
