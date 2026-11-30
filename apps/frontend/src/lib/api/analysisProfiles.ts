import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

export type AnalysisProfileKind = 'trip' | 'scoring' | 'alerts' | 'fuel';
type AnalysisScope = 'ORGANIZATION' | 'GROUP' | 'VEHICLE';

/** What says a unit is under way (#115). */
export type TripDetectionSource = 'ignition' | 'speed' | 'gps';

/** What counts as a trip; every default is what detection ran on before #115. */
export interface TripProfile {
  detection: TripDetectionSource[];
  speedThreshold: number;
  idleTimeoutMs: number;
  minTripDurationMs: number;
  minTripDistanceKm: number;
  minMovingSpeed: number;
  minMovingMs: number;
  ignitionOffGraceMs: number;
  /** 0: a silence never splits a trip. */
  maxGapMs: number;
  /** 0: no fix is dropped as a jump. */
  maxValidSpeedKmh: number;
  /** A sensor of the unit, by name; null reads the ignition channel. */
  ignitionSensor: string | null;
  /** A sensor of the unit, by name, marking trips private; null classifies nothing. */
  privateSensor: string | null;
}

export interface ScoringProfile {
  weights: { fuel: number; idling: number; harsh: number; speeding: number; rpm: number };
  idling: { goodRatio: number; poorRatio: number };
  rpm: { overRevRpm: number; goodRatio: number; poorRatio: number };
  speeding: { goodAvgExcessKmh: number; poorAvgExcessKmh: number };
  harsh: { goodPer100Km: number; poorPer100Km: number };
  minScoredDistanceKm: number;
  shortTripPenaltyPerEvent: number;
  /** Driving Score accumulation; violations count from `since`. */
  drivingScore?: {
    metric?: 'distance' | 'duration';
    bands?: { excellent: number; good: number; average: number };
    minDistanceKm?: number;
    since?: string | null;
  };
}

/** The fuel module of a unit (#114); every default is what detection ran on before it. */
export interface FuelProfile {
  enabled: boolean;
  /** Sensor ids from the unit's own list, summed into one level; empty = first fuel sensor. */
  levelSensors: string[];
  minFillLiters: number;
  fillSettleMs: number;
  ignoreFillWhileMoving: boolean;
  fillMergeMs: number;
  minDrainLiters: number;
  maxDrainRateLps: number;
  detectDrainWhileMoving: boolean;
  drainIgnition: 'any' | 'off' | 'on';
  drainTimeThresholdMs: number;
  drainMergeMs: number;
  smoothingWindow: number;
  noiseFilterLiters: number;
  maxJumpLiters: number;
  movingSpeedKmh: number;
  consumptionMethod: 'sensor' | 'rate';
  normLPer100Km: number;
  normIdleLPerHour: number;
  seasonalMultiplier: number;
  seasonalMonths: number[];
}

export type AnalysisProfileRow =
  paths['/v1/analysis-profiles']['put']['responses'][200]['content']['application/json'];

export interface ProfileListResponse<TConfig> {
  kind: AnalysisProfileKind;
  /** What a fleet that has configured nothing would get. */
  defaults: TConfig;
  /** What this fleet gets today, defaults with its own layer applied. */
  effective: TConfig;
  profiles: AnalysisProfileRow[];
}

type AlertSettingsResponse =
  paths['/v1/alert-settings']['get']['responses'][200]['content']['application/json'];

export type AlertSetting = AlertSettingsResponse['alerts'][number];

// Kept hand-written: callers build one flat shape for every scope while the
// contract narrows groupId/vehicleId per scope variant.
export interface UpsertProfileInput {
  kind: AnalysisProfileKind;
  scope: AnalysisScope;
  groupId?: string;
  vehicleId?: string;
  name?: string;
  config: Record<string, unknown>;
}

export async function getAnalysisProfiles<TConfig>(
  kind: AnalysisProfileKind
): Promise<ProfileListResponse<TConfig>> {
  // The schema types `defaults`/`effective` as open objects while callers read
  // them as a concrete config, so the generic view is kept and cast here.
  const response = await request(sdk.GET('/v1/analysis-profiles', { params: { query: { kind } } }));
  return response as unknown as ProfileListResponse<TConfig>;
}

export async function getAlertSettings(): Promise<{ alerts: AlertSetting[] }> {
  return request(sdk.GET('/v1/alert-settings'));
}

export async function upsertAnalysisProfile(data: UpsertProfileInput): Promise<AnalysisProfileRow> {
  // Flat input covers every scope; the schema narrows per scope, so cast to the SDK body here.
  return request(
    sdk.PUT('/v1/analysis-profiles', {
      body: data as paths['/v1/analysis-profiles']['put']['requestBody']['content']['application/json'],
    })
  );
}
