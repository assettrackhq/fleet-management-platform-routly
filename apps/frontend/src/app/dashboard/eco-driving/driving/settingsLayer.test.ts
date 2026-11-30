import { describe, expect, it } from 'vitest';
import type { AnalysisProfileRow } from '@/lib/api';
import { calculatorsLayer, orgLayer, scoringLayer } from './settingsLayer';

const row = (scope: string, config: object) => ({ scope, config }) as unknown as AnalysisProfileRow;

const tier = (minValue: number, weight: number) => ({
  minValue,
  weight,
  severity: 'MEDIUM' as const,
});

describe('the scoring layer Apply writes', () => {
  it('keeps the overrides and the start date the panel does not edit', () => {
    const stored = orgLayer([
      row('SYSTEM', { idling: { maxIdleMinutes: 99 } }),
      row('ORGANIZATION', {
        weights: { speeding: 0.5 },
        drivingScore: { since: '2026-09-01T00:00:00.000Z', metric: 'distance' },
      }),
    ]);
    const next = scoringLayer(stored, {
      metric: 'duration',
      bands: { excellent: 90, good: 75, average: 50 },
      minDistanceKm: 20,
    });
    expect(next).toEqual({
      weights: { speeding: 0.5 },
      drivingScore: {
        since: '2026-09-01T00:00:00.000Z',
        metric: 'duration',
        bands: { excellent: 90, good: 75, average: 50 },
        minDistanceKm: 20,
      },
    });
  });

  it('starts from nothing when the fleet has no layer of its own', () => {
    expect(orgLayer(undefined)).toEqual({});
    expect(orgLayer([row('SYSTEM', { a: 1 })])).toEqual({});
  });
});

describe('the calculators layer Apply writes', () => {
  const effective = {
    speeding: { scoring: { criterion: 'speeding', tiers: [tier(5, 1), tier(20, 3)] } },
    braking: { scoring: { criterion: 'braking', tiers: [tier(1, 2)] } },
    idling: { scoring: null },
  };

  it('writes only the criteria whose tiers changed, on top of the stored layer', () => {
    const next = calculatorsLayer({ braking: { threshold: 0.4 } }, effective, [
      { key: 'speeding', tiers: [tier(5, 1), tier(20, 3)] },
      { key: 'braking', tiers: [tier(1, 5)] },
    ]);
    expect(next).toEqual({
      braking: { threshold: 0.4, scoring: { criterion: 'braking', tiers: [tier(1, 5)] } },
    });
  });

  it('never freezes the defaults into the layer when nothing was edited', () => {
    const next = calculatorsLayer({}, effective, [
      { key: 'speeding', tiers: [tier(5, 1), tier(20, 3)] },
      { key: 'braking', tiers: [tier(1, 2)] },
    ]);
    expect(next).toEqual({});
  });
});
