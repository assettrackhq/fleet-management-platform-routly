import type { ScoringProfile } from '@/lib/api';

export type Weights = ScoringProfile['weights'];

/**
 * The order the components are shown in. The labels live in the locale files
 * under `analysisSettings.scoring`, keyed by the same names.
 */
export const WEIGHTS: { key: keyof Weights }[] = [
  { key: 'fuel' },
  { key: 'idling' },
  { key: 'harsh' },
  { key: 'speeding' },
  { key: 'rpm' },
];

export function weightsTotal(weights: Weights): number {
  return WEIGHTS.reduce((sum, w) => sum + (weights[w.key] ?? 0), 0);
}

/**
 * The API refuses weights that do not add to one: a score on a different scale
 * from every other fleet's is not comparable to anything, its own history
 * included. Checked here too so the Save button says so before the round trip.
 */
export function weightsAreValid(weights: Weights): boolean {
  return Math.abs(weightsTotal(weights) - 1) < 1e-9;
}
