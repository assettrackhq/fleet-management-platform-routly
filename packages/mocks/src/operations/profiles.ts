import { BUILTIN_SCORING } from '@routly/shared';

/** Analysis profiles: the demo defaults, and the overrides a visitor edits during their visit. */

/**
 * The analysis profiles, as the demo has them.
 *
 * Held in module state rather than returned as constants so a visitor who
 * changes a threshold sees it stay changed for the rest of their visit. The
 * demo is the product's shop window: settings that snap back the moment you
 * save them read as broken rather than as mocked.
 */
export const DEMO_TRIP_DEFAULTS = {
  detection: ['ignition', 'speed'] as string[],
  speedThreshold: 3,
  idleTimeoutMs: 600000,
  minTripDurationMs: 60000,
  minTripDistanceKm: 0.3,
  minMovingSpeed: 3,
  minMovingMs: 60000,
  ignitionOffGraceMs: 60000,
  maxGapMs: 0,
  maxValidSpeedKmh: 0,
  ignitionSensor: null as string | null,
  privateSensor: null as string | null,
};

/** The backend's shipped fuel module (#114): the thresholds detection ran on before it. */
export const DEMO_FUEL_DEFAULTS = {
  enabled: true,
  levelSensors: [] as string[],
  minFillLiters: 5,
  fillSettleMs: 0,
  ignoreFillWhileMoving: false,
  fillMergeMs: 600_000,
  minDrainLiters: 5,
  maxDrainRateLps: 1,
  detectDrainWhileMoving: false,
  drainIgnition: 'any',
  drainTimeThresholdMs: 300_000,
  drainMergeMs: 600_000,
  smoothingWindow: 3,
  noiseFilterLiters: 2,
  maxJumpLiters: 200,
  movingSpeedKmh: 5,
  consumptionMethod: 'sensor',
  normLPer100Km: 0,
  normIdleLPerHour: 0,
  seasonalMultiplier: 1,
  seasonalMonths: [] as number[],
};

export const DEMO_SCORING_DEFAULTS = {
  weights: { fuel: 0.4, idling: 0.2, harsh: 0.2, speeding: 0.15, rpm: 0.05 },
  idling: { goodRatio: 0.05, poorRatio: 0.5 },
  rpm: { overRevRpm: 2500, goodRatio: 0.02, poorRatio: 0.4 },
  speeding: { goodAvgExcessKmh: 0, poorAvgExcessKmh: 15 },
  harsh: { goodPer100Km: 0, poorPer100Km: 20 },
  minScoredDistanceKm: 0.5,
  shortTripPenaltyPerEvent: 12,
};

/**
 * The interval calculators that carry a `scoring` block, as the backend's
 * built-ins define them (`calculators/engine/builtins.ts`): the four Driving
 * Score criteria with their tiers, plus one calculator without scoring so the
 * settings panel's filter has something to leave out.
 */
export const DEMO_CALCULATOR_DEFAULTS: Record<string, Record<string, unknown>> = {
  idle: { slug: 'idle', name: 'Idling', severity: 'MEDIUM', scoring: null },
  speeding: {
    slug: 'speeding',
    name: 'Speeding',
    severity: 'HIGH',
    scoring: BUILTIN_SCORING.speeding,
  },
  'harsh-acceleration': {
    slug: 'harsh-acceleration',
    name: 'Harsh acceleration',
    severity: 'MEDIUM',
    scoring: BUILTIN_SCORING.harshAcceleration,
  },
  'harsh-braking': {
    slug: 'harsh-braking',
    name: 'Harsh braking',
    severity: 'MEDIUM',
    scoring: BUILTIN_SCORING.harshBraking,
  },
  'harsh-cornering': {
    slug: 'harsh-cornering',
    name: 'Harsh cornering',
    severity: 'MEDIUM',
    scoring: BUILTIN_SCORING.harshCornering,
  },
};

export const demoProfileOverrides: Record<string, Record<string, unknown>> = {
  trip: {},
  fuel: {},
  scoring: {},
  alerts: {},
  calculators: {},
};
