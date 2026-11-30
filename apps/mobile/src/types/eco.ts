import { ECO_LEVEL_COLORS, ECO_UNSCORED_COLOR } from '@routly/shared';
import type { EcoDriversResponse } from './api';

/**
 * Driver-behaviour scoring, as `/v1/analytics/ecodriving/*` describes it.
 *
 * The rollup responses come from the generated contract (`openapi.json` via
 * `@routly/sdk`) instead of hand-written interfaces.
 */

// NOTE: kept hand-written — callers pass arrays while the server takes
// comma-joined strings, so the api layer translates between the two.
export interface EcoScoreParams {
  from: string;
  to: string;
  vehicleIds?: string[];
  driverIds?: string[];
  limit?: number;
}

/** Averaged per-component sub-scores, 0–100. */

type DriverEcoSummary = EcoDriversResponse['drivers'][number];

export type SeverityLevel = NonNullable<DriverEcoSummary['level']>;

export function ecoLevelColor(level: SeverityLevel | null): string {
  return level ? ECO_LEVEL_COLORS[level] : ECO_UNSCORED_COLOR;
}
