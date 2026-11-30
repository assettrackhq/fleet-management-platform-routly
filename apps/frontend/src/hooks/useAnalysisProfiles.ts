import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type AnalysisProfileKind,
  getAlertSettings,
  getAnalysisProfiles,
  type ScoringProfile,
  type UpsertProfileInput,
  upsertAnalysisProfile,
} from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';

export const analysisProfileKeys = {
  all: ['analysis-profiles'] as const,
  kind: (kind: AnalysisProfileKind) => [...analysisProfileKeys.all, kind] as const,
  alerts: () => [...analysisProfileKeys.all, 'alert-settings'] as const,
  inheritance: (kind: AnalysisProfileKind, target: string) =>
    [...analysisProfileKeys.kind(kind), 'inheritance', target] as const,
};

export function useScoringProfile(enabled = true) {
  return useQuery({
    queryKey: analysisProfileKeys.kind('scoring'),
    queryFn: () => getAnalysisProfiles<ScoringProfile>('scoring'),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

export function useAlertSettings(enabled = true) {
  return useQuery({
    queryKey: analysisProfileKeys.alerts(),
    queryFn: getAlertSettings,
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

/**
 * Every profile write invalidates the whole family: an alert override changes
 * what /v1/alert-settings reports, and a trip override changes what the list
 * for that kind holds. Narrower invalidation would leave one of the two views
 * showing a value the fleet no longer uses.
 */
export function useUpsertAnalysisProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpsertProfileInput) => upsertAnalysisProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: analysisProfileKeys.all });
    },
  });
}
