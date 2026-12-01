import type { Palette } from '@/design/colors';
import type { DrivingSummaryResponse } from './api';
import { ecoLevelColor, type SeverityLevel } from './eco';

/**
 * Driving Score, as `/v1/analytics/driving/*` describes it.
 *
 * The rollup responses come from the generated contract (`openapi.json` via
 * `@routly/sdk`) instead of hand-written interfaces — the same arrangement
 * `types/eco.ts` uses for the Efficiency endpoints.
 */

// NOTE: kept hand-written — callers pass arrays while the server takes
// comma-joined strings, so the api layer translates between the two.
export interface DrivingSummaryParams {
  from: string;
  to: string;
  by?: 'driver' | 'vehicle' | 'fleet';
  vehicleIds?: string[];
  driverIds?: string[];
  criteria?: string[];
}

export type DrivingDailyParams = Omit<DrivingSummaryParams, 'by'>;

// NOTE: kept hand-written — `limit`/`cursor` paginate and `severity`/`minValue`
// filter, none of which belong on the summary params above.
export interface DrivingViolationsParams extends DrivingDailyParams {
  severity?: Array<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>;
  minValue?: number;
  limit?: number;
  cursor?: string;
}

export type DrivingSummaryRow = DrivingSummaryResponse['rows'][number];

export type DrivingFleetSummary = DrivingSummaryResponse['fleet'];

export type DrivingTrend = DrivingSummaryResponse['trend'];

export type DrivingCriterionShare = DrivingSummaryResponse['criteria'][number];

/** Excellent ≥ 95, good ≥ 80, average ≥ 60, poor below — null means too little driving to score. */
export type DrivingLevel = NonNullable<DrivingSummaryRow['level']>;

/**
 * The palette role each band is drawn in — success, accent, warning, danger:
 * the 600s on the light card and the 400s on the dark one (apps/docs/docs/mobile/design.md),
 * so a band keeps its contrast in both themes. Faint grey is "not scored",
 * not a fifth band.
 */
const DRIVING_LEVEL_ROLE: Record<DrivingLevel, keyof Palette> = {
  excellent: 'success',
  good: 'accent',
  average: 'warning',
  poor: 'danger',
};

function drivingLevelColor(level: DrivingLevel | null, palette: Palette): string {
  return palette[level ? DRIVING_LEVEL_ROLE[level] : 'textFaint'];
}

/**
 * The fleet rollup carries an average but no band — the band is derived here
 * from the default thresholds. An organisation that customised its bands sees
 * the server's exact band on every ranking row; only this fleet word can be a
 * step off, which beats showing no word at all.
 */
export function levelForScore(score: number | null): DrivingLevel | null {
  if (score === null) return null;
  if (score >= 95) return 'excellent';
  if (score >= 80) return 'good';
  if (score >= 60) return 'average';
  return 'poor';
}

function isDrivingLevel(level: string): level is DrivingLevel {
  return level === 'excellent' || level === 'good' || level === 'average' || level === 'poor';
}

/**
 * The ring and ranking rows are shared with the Efficiency screen, whose
 * bands are Green/Yellow/Red. One resolver keeps the shared components from
 * caring which scoring produced the level.
 */
export function scoreLevelColor(
  level: SeverityLevel | DrivingLevel | null,
  palette: Palette
): string {
  if (level === null) return ecoLevelColor(null);
  return isDrivingLevel(level) ? drivingLevelColor(level, palette) : ecoLevelColor(level);
}

/** Where each band's name is read from. The API sends the slug, not words. */
export const DRIVING_LEVEL_KEYS = {
  excellent: 'driving.levels.excellent',
  good: 'driving.levels.good',
  average: 'driving.levels.average',
  poor: 'driving.levels.poor',
} as const satisfies Record<DrivingLevel, string>;
