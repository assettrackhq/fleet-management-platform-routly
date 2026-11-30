import type { DrivingDataset } from './fetch.js';
import type { CriterionCell, ScoreOptions } from './score.js';

export type SummaryBy = 'driver' | 'vehicle' | 'fleet';

export interface SummaryRow {
  id: string;
  name: string | null;
  extra: Record<string, unknown>;
  trips: number;
  distanceKm: number;
  durationSec: number;
  violations: number;
  score: number | null;
  level: string | null;
  criteria: Record<string, CriterionCell>;
  cost: number;
  rate: number;
  per100: { trips: number; cost: number; violations: number };
}

export interface SummaryResult {
  rows: SummaryRow[];
  fleet: {
    trips: number;
    distanceKm: number;
    durationSec: number;
    avgScore: number | null;
    avgScoreViolators: number | null;
    violations: number;
    violationsPer100km: number;
    costPer100km: number;
  };
  trend: { first: number | null; second: number | null; changePct: number | null };
  criteria: Array<{
    slug: string;
    name: string;
    criterion: string;
    colorIndex: number;
    share: number;
  }>;
}

export interface SummaryInput {
  dataset: DrivingDataset;
  by: SummaryBy;
  from: Date;
  to: Date;
  opts: ScoreOptions;
  /** Profile criterion order; unseen slugs append after, `other` stays last. */
  criteriaOrder: string[];
}
