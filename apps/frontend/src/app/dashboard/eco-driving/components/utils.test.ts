import { describe, expect, it } from 'vitest';
import type { EcoTotals } from '@/lib/api';
import {
  formatScore,
  fuelEfficiency,
  harshEventRate,
  harshTotal,
  idleMinutes,
  scoreToSeverity,
} from './utils';

const baseTotals: EcoTotals = {
  distanceKm: 200,
  durationSec: 3600,
  idleSec: 600,
  harshAccelCount: 2,
  harshBrakeCount: 3,
  harshCornerCount: 1,
  fuelConsumedLiters: 16,
  fuelDistanceKm: 200,
};

describe('scoreToSeverity', () => {
  it('maps scores to the backend traffic-light thresholds', () => {
    expect(scoreToSeverity(85)).toBe('Green');
    expect(scoreToSeverity(80)).toBe('Green');
    expect(scoreToSeverity(70)).toBe('Yellow');
    expect(scoreToSeverity(60)).toBe('Yellow');
    expect(scoreToSeverity(59)).toBe('Red');
    expect(scoreToSeverity(null)).toBeNull();
  });
});

describe('eco totals derivations', () => {
  it('computes fuel efficiency in L/100km', () => {
    expect(fuelEfficiency(baseTotals)).toBeCloseTo(8); // 16L / 200km * 100
    // Without a matched distance it falls back to the total, so an older
    // backend that does not send one still renders a number.
    expect(fuelEfficiency({ ...baseTotals, fuelDistanceKm: null })).toBeCloseTo(8);
  });

  it('divides by the distance the fuel was burnt over, not the fleet total', () => {
    // Half the fleet's kilometres came from vehicles with no fuel sensor.
    // Against the full 200 km this reads 8 L/100km; against the 50 km that
    // actually reported, 32 — which is the truth about those vehicles.
    expect(fuelEfficiency({ ...baseTotals, fuelDistanceKm: 50 })).toBeCloseTo(32);
  });

  it('refuses a figure no vehicle could produce', () => {
    // 888 L over 57 km: a probe that jumps.
    expect(
      fuelEfficiency({ ...baseTotals, fuelConsumedLiters: 888, fuelDistanceKm: 56.64 })
    ).toBeNull();
  });

  it('returns null fuel efficiency when fuel or distance is missing', () => {
    expect(fuelEfficiency({ ...baseTotals, fuelConsumedLiters: null })).toBeNull();
    expect(fuelEfficiency({ ...baseTotals, distanceKm: 0, fuelDistanceKm: 0 })).toBeNull();
    expect(fuelEfficiency(null)).toBeNull();
  });

  it('computes idle minutes and harsh aggregates', () => {
    expect(idleMinutes(baseTotals)).toBe(10);
    expect(harshTotal(baseTotals)).toBe(6);
    expect(harshEventRate(baseTotals)).toBeCloseTo(3); // 6 / 200 * 100
    expect(harshEventRate({ ...baseTotals, distanceKm: 0 })).toBeNull();
  });
});

describe('formatScore', () => {
  it('rounds to integer and dashes nullish values', () => {
    expect(formatScore(82.6)).toBe('83');
    expect(formatScore(null)).toBe('—');
    expect(formatScore(undefined)).toBe('—');
  });
});
