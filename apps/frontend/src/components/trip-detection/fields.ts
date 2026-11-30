import type { TripProfile } from '@/lib/api';

/**
 * Trip detection's numeric fields (#115), grouped as the form draws them. The
 * engine stores milliseconds and kilometres; a person thinks in seconds,
 * minutes and metres, so each field carries its scale both ways.
 */

// minMovingSpeed stays in the stored shape but the engine does not read it, so it is not edited here.
type NumberKey = Exclude<
  { [K in keyof TripProfile]: TripProfile[K] extends number ? K : never }[keyof TripProfile],
  'minMovingSpeed'
>;

export interface TripNumberField {
  key: NumberKey;
  unit: 'kmh' | 's' | 'm' | 'min';
  /** Stored = shown × scale. */
  scale?: number;
  step: number;
  /** Means something only when ignition detects trips. */
  ignitionOnly?: boolean;
  hint?: boolean;
  /** 0 turns the check off, and reads as "off" rather than as a value. */
  zeroIsOff?: boolean;
}

export type TripFieldGroup = 'trips' | 'stops' | 'quality';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

export const TRIP_FIELDS: Record<TripFieldGroup, TripNumberField[]> = {
  trips: [
    { key: 'speedThreshold', unit: 'kmh', step: 1 },
    { key: 'minTripDurationMs', unit: 's', scale: SECOND, step: 5 },
    { key: 'minTripDistanceKm', unit: 'm', scale: 0.001, step: 50 },
    { key: 'minMovingMs', unit: 's', scale: SECOND, step: 5 },
  ],
  stops: [
    { key: 'idleTimeoutMs', unit: 'min', scale: MINUTE, step: 1, hint: true },
    {
      key: 'ignitionOffGraceMs',
      unit: 's',
      scale: SECOND,
      step: 5,
      ignitionOnly: true,
      hint: true,
    },
  ],
  quality: [
    { key: 'maxGapMs', unit: 'min', scale: MINUTE, step: 1, hint: true, zeroIsOff: true },
    { key: 'maxValidSpeedKmh', unit: 'kmh', step: 10, hint: true, zeroIsOff: true },
  ],
};
