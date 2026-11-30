import type { TripSummarySeriesRow, TripSummaryTotalsRow } from './schemas.js';

/**
 * Convert unknown value to number
 */
const toNumber = (value: unknown): number => {
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.length > 0) return Number(value);
  return 0;
};

/**
 * Build trip summary response from raw database results
 */
export function buildTripsSummaryResponse(
  totals: TripSummaryTotalsRow | undefined,
  seriesRows: TripSummarySeriesRow[]
) {
  const byType = {
    UNCLASSIFIED: toNumber(totals?.unclassified),
    BUSINESS: toNumber(totals?.business),
    PERSONAL: toNumber(totals?.personal),
    COMMUTE: toNumber(totals?.commute),
  };

  const series = seriesRows.map((row) => ({
    period: row.period instanceof Date ? row.period.toISOString().slice(0, 10) : String(row.period),
    totalTrips: toNumber(row.total_trips),
    totalDistance: Math.round(toNumber(row.total_distance) * 100) / 100,
    totalDuration: toNumber(row.total_duration),
    byType: {
      UNCLASSIFIED: toNumber(row.unclassified),
      BUSINESS: toNumber(row.business),
      PERSONAL: toNumber(row.personal),
      COMMUTE: toNumber(row.commute),
    },
  }));

  return {
    totalTrips: toNumber(totals?.total_trips),
    totalDistance: Math.round(toNumber(totals?.total_distance) * 100) / 100,
    totalDuration: toNumber(totals?.total_duration),
    byType,
    series,
  };
}
