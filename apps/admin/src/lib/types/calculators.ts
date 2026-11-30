import type { paths } from '@routly/sdk';

// NOTE: kept hand-written — the SDK serves analysis-profile `config` as an
// untyped record, while the calculators screens read the typed bundle below.
export type Selector =
  | { type: 'expression'; expr: string }
  | { type: 'geofence'; geofences: string[]; inside: boolean }
  | { type: 'datetime'; days: number[]; from?: string; to?: string }
  | { type: 'activity'; calculator: string };

// NOTE: kept hand-written — same untyped-`config` reason as `Selector`.
export type Counter =
  | { type: 'parameter'; sensor: string; method: string; as: string }
  | { type: 'duration'; as: string }
  | { type: 'route'; as: string }
  | { type: 'distance'; as: string };

// NOTE: kept hand-written — same untyped-`config` reason as `Selector`.
export interface Behavior {
  minActiveS: number;
  maxActiveS: number | null;
  maxInactiveS: number;
  minDurationS: number;
  maxDurationS: number | null;
  minDistanceKm: number | null;
}

// NOTE: kept hand-written — same untyped-`config` reason as `Selector`.
export interface Calculator {
  slug: string;
  name: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isEnabled: boolean;
  partitionBy: { type: 'geofence' } | { type: 'sensor'; sensor: string } | null;
  selectors: Selector[];
  behavior: Behavior;
  counters: Counter[];
  notifications: { onStart: { delayS?: number } | null; onEnd: object | null };
}

// NOTE: kept hand-written — tied to the hand-written `Calculator` above.
export type CalculatorsProfile = Record<string, Calculator>;

// NOTE: kept hand-written — tied to the hand-written `CalculatorsProfile` above.
export interface ProfileList {
  kind: string;
  /** What the shipped bundle says, before any override. */
  defaults: CalculatorsProfile;
  /** Defaults with this organisation's overrides applied — what the engine runs. */
  effective: CalculatorsProfile;
  profiles: { id: string; scope: string; version: number; config: CalculatorsProfile }[];
}

export type BackfillResult =
  paths['/v1/admin/intervals/backfill']['post']['responses'][200]['content']['application/json'];
