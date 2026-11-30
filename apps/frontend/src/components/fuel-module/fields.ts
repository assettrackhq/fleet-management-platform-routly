import type { ShownSource } from '@/components/profile-inheritance/useProfileLayer';
import type { FuelProfile, ProfileTarget } from '@/lib/api';

/** Where a field's value comes from, and the rung being edited, which names its own changes. */
export interface FuelSource {
  of: (key: keyof FuelProfile & string) => ShownSource | undefined;
  scope: ProfileTarget['scope'];
}

/**
 * The fuel module's fields (#114), grouped as the section draws them. The
 * engine stores milliseconds; a person thinks in seconds and minutes, so each
 * number carries its scale both ways.
 */

type NumberKey = {
  [K in keyof FuelProfile]: FuelProfile[K] extends number ? K : never;
}[keyof FuelProfile];
type BooleanKey = {
  [K in keyof FuelProfile]: FuelProfile[K] extends boolean ? K : never;
}[keyof FuelProfile];

type FuelUnit = 'l' | 's' | 'min' | 'lps' | 'kmh' | 'readings' | 'lPer100' | 'lPerHour' | 'x';

export type FuelField =
  | { kind: 'number'; key: NumberKey; unit: FuelUnit; scale?: number; step?: number }
  | { kind: 'boolean'; key: BooleanKey }
  | { kind: 'select'; key: 'drainIgnition' | 'consumptionMethod'; options: readonly string[] }
  | { kind: 'months'; key: 'seasonalMonths' };

export type FuelGroup = 'fill' | 'drain' | 'filtration' | 'consumption';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

export const FUEL_GROUPS: Record<FuelGroup, FuelField[]> = {
  fill: [
    { kind: 'number', key: 'minFillLiters', unit: 'l', step: 1 },
    { kind: 'number', key: 'fillSettleMs', unit: 's', scale: SECOND, step: 10 },
    { kind: 'number', key: 'fillMergeMs', unit: 'min', scale: MINUTE, step: 1 },
    { kind: 'boolean', key: 'ignoreFillWhileMoving' },
  ],
  drain: [
    { kind: 'number', key: 'minDrainLiters', unit: 'l', step: 1 },
    { kind: 'number', key: 'maxDrainRateLps', unit: 'lps', step: 0.1 },
    { kind: 'number', key: 'drainTimeThresholdMs', unit: 'min', scale: MINUTE, step: 1 },
    { kind: 'number', key: 'drainMergeMs', unit: 'min', scale: MINUTE, step: 1 },
    { kind: 'select', key: 'drainIgnition', options: ['any', 'off', 'on'] },
    { kind: 'boolean', key: 'detectDrainWhileMoving' },
  ],
  filtration: [
    { kind: 'number', key: 'smoothingWindow', unit: 'readings', step: 1 },
    { kind: 'number', key: 'noiseFilterLiters', unit: 'l', step: 0.5 },
    { kind: 'number', key: 'maxJumpLiters', unit: 'l', step: 10 },
    { kind: 'number', key: 'movingSpeedKmh', unit: 'kmh', step: 1 },
  ],
  consumption: [
    { kind: 'select', key: 'consumptionMethod', options: ['sensor', 'rate'] },
    { kind: 'number', key: 'normLPer100Km', unit: 'lPer100', step: 0.5 },
    { kind: 'number', key: 'normIdleLPerHour', unit: 'lPerHour', step: 0.1 },
    { kind: 'number', key: 'seasonalMultiplier', unit: 'x', step: 0.05 },
    { kind: 'months', key: 'seasonalMonths' },
  ],
};

/** The norm's own fields only mean something when consumption is by norm. */
export const NORM_KEYS = new Set<keyof FuelProfile>([
  'normLPer100Km',
  'normIdleLPerHour',
  'seasonalMultiplier',
  'seasonalMonths',
]);

export const toShown = (field: { scale?: number }, stored: number) =>
  Math.round((stored / (field.scale ?? 1)) * 1000) / 1000;
export const toStored = (field: { scale?: number }, shown: number) =>
  Math.round(shown * (field.scale ?? 1) * 1000) / 1000;
