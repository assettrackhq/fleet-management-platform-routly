import { useQuery } from '@tanstack/react-query';
import { analysisProfileKeys } from '@/hooks/useAnalysisProfiles';
import { type AnalysisProfileKind, getAnalysisProfiles } from '@/lib/api';
import type { ScoringTierDraft } from './ScoringTiersEditor';

interface CalculatorScoring {
  name?: string;
  scoring?: {
    criterion: string;
    tiers: ScoringTierDraft[];
  } | null;
}

export type CalculatorsConfig = Record<string, CalculatorScoring>;
export const CALCULATORS = 'calculators' as AnalysisProfileKind;

/** The per-criterion scoring tiers, read while the settings panel is open. */
export function useCalculatorsProfile(enabled: boolean) {
  return useQuery({
    queryKey: analysisProfileKeys.kind(CALCULATORS),
    queryFn: () => getAnalysisProfiles<CalculatorsConfig>(CALCULATORS),
    enabled,
  });
}
