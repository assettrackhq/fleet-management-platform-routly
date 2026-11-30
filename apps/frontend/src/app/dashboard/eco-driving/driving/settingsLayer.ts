import type { ScoreBands } from '@/components/scoring/scoreMath';
import type { AnalysisProfileRow } from '@/lib/api';
import type { ScoringTierDraft } from './ScoringTiersEditor';

/**
 * What Apply writes, as a diff on the organisation's own layer.
 *
 * `PUT /v1/analysis-profiles` replaces the layer at its scope, and a layer is a
 * diff from the defaults (see the backend's `resolve.ts`). Writing only
 * `{ drivingScore }` deleted every other override the fleet had — eco weights,
 * idling, rpm — and `drivingScore.since` with them, which is what trims old
 * data and shows the "collecting" state. Writing the *effective* calculators
 * did the opposite: it froze today's system defaults into the org layer, so a
 * later change to a default never reached this fleet. Both start from the
 * stored org layer here and change only what the panel edits.
 */

type Layer = Record<string, unknown>;

export function orgLayer(rows: readonly AnalysisProfileRow[] | undefined): Layer {
  const row = rows?.find((profile) => profile.scope === 'ORGANIZATION');
  return { ...((row?.config as Layer | undefined) ?? {}) };
}

export interface ScoringDraft {
  metric: 'distance' | 'duration';
  bands: ScoreBands;
  minDistanceKm: number;
}

export function scoringLayer(stored: Layer, draft: ScoringDraft): Layer {
  const drivingScore = (stored.drivingScore as Layer | undefined) ?? {};
  return {
    ...stored,
    drivingScore: {
      ...drivingScore,
      metric: draft.metric,
      bands: draft.bands,
      minDistanceKm: draft.minDistanceKm,
    },
  };
}

interface CalculatorScoring {
  scoring?: { criterion: string; tiers: ScoringTierDraft[] } | null;
}

/**
 * The stored calculators layer with the tiers of each edited criterion set,
 * and nothing else: a criterion whose tiers match what the fleet already gets
 * is left out, so it keeps following the default.
 */
export function calculatorsLayer(
  stored: Layer,
  effective: Record<string, CalculatorScoring>,
  drafts: ReadonlyArray<{ key: string; tiers: ScoringTierDraft[] }>
): Layer {
  const next: Layer = { ...stored };
  for (const draft of drafts) {
    const scoring = effective[draft.key]?.scoring;
    if (!scoring) continue;
    if (JSON.stringify(scoring.tiers) === JSON.stringify(draft.tiers)) continue;
    const own = (stored[draft.key] as Layer | undefined) ?? {};
    next[draft.key] = {
      ...own,
      scoring: { criterion: scoring.criterion, tiers: draft.tiers },
    };
  }
  return next;
}
