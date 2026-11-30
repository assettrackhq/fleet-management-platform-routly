import { useQuery } from '@tanstack/react-query';
import { type FuelProfile, getAnalysisProfiles } from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';
import { analysisProfileKeys } from './useAnalysisProfiles';

/**
 * The fuel module (#114): the fleet's defaults and every unit's own layer come
 * from one list, under the same key as the other analysis profiles so a save
 * through `useUpsertAnalysisProfile` refreshes it.
 */
export function useFuelProfile(enabled = true) {
  return useQuery({
    queryKey: analysisProfileKeys.kind('fuel'),
    queryFn: () => getAnalysisProfiles<FuelProfile>('fuel'),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}
