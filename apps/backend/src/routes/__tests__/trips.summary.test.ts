import { describe, expect, it } from 'vitest';
import { buildTripsSummaryResponse } from '../trips/export/index.js';

describe('buildTripsSummaryResponse', () => {
  it('normalizes totals and series values', () => {
    const totals = {
      total_trips: 5n,
      total_distance: 123.4567,
      total_duration: 7200,
      business: 2n,
      personal: 1n,
      commute: 1n,
      unclassified: 1n,
    };

    const series = [
      {
        period: new Date('2024-01-01T00:00:00Z'),
        total_trips: 3n,
        total_distance: 100.1234,
        total_duration: 3600,
        business: 1n,
        personal: 1n,
        commute: 0n,
        unclassified: 1n,
      },
      {
        period: new Date('2024-01-02T00:00:00Z'),
        total_trips: 2n,
        total_distance: 23.3333,
        total_duration: 3600,
        business: 1n,
        personal: 0n,
        commute: 1n,
        unclassified: 0n,
      },
    ];

    const result = buildTripsSummaryResponse(totals, series);

    expect(result.totalTrips).toBe(5);
    expect(result.totalDistance).toBe(123.46);
    expect(result.totalDuration).toBe(7200);
    expect(result.byType).toEqual({
      UNCLASSIFIED: 1,
      BUSINESS: 2,
      PERSONAL: 1,
      COMMUTE: 1,
    });
    expect(result.series).toHaveLength(2);
    expect(result.series[0]).toMatchObject({
      period: '2024-01-01',
      totalTrips: 3,
      totalDistance: 100.12,
      totalDuration: 3600,
      byType: {
        UNCLASSIFIED: 1,
        BUSINESS: 1,
        PERSONAL: 1,
        COMMUTE: 0,
      },
    });
  });
});
