import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/**
 * Eco-driving API client.
 *
 * Hits the dedicated eco-engine endpoints (`/v1/analytics/ecodriving/*`), which
 * return REAL per-trip EcoScores on a 0–100 scale (separate from the safety
 * score). These functions return the backend response shapes verbatim so the
 * eco-driving page can surface the rich breakdown (per-component sub-scores,
 * severity level, fuel L/100km, idle minutes, harsh-event rate, etc.).
 */

// Kept hand-written: callers pass arrays while the server takes comma-joined
// strings, so buildParams below translates between the two.
export interface EcoScoreParams {
  from: string;
  to: string;
  vehicleIds?: string[];
  driverIds?: string[];
  limit?: number;
}

export type DriversResponse =
  paths['/v1/analytics/ecodriving/drivers']['get']['responses'][200]['content']['application/json'];

type DriverEcoSummary = DriversResponse['drivers'][number];

export type VehiclesResponse =
  paths['/v1/analytics/ecodriving/vehicles']['get']['responses'][200]['content']['application/json'];

export type FleetResponse =
  paths['/v1/analytics/ecodriving/fleet']['get']['responses'][200]['content']['application/json'];

export type FleetEcoSummary = FleetResponse['fleet'];

export type TripsResponse =
  paths['/v1/analytics/ecodriving/trips']['get']['responses'][200]['content']['application/json'];

export type TripEcoRow = TripsResponse['trips'][number];

/** Averaged per-component sub-scores (0–100), null when absent. */
export interface EcoComponents {
  fuel: number | null;
  idling: number | null;
  harsh: number | null;
  speeding: number | null;
  rpm: number | null;
}

/** Summed raw metrics across the rolled-up trips. */
export interface EcoTotals {
  distanceKm: number;
  durationSec: number;
  idleSec: number;
  harshAccelCount: number;
  harshBrakeCount: number;
  harshCornerCount: number;
  fuelConsumedLiters: number | null;
  /** Distance of the trips that reported those litres — the right denominator. */
  fuelDistanceKm: number | null;
}

export interface EcoSummaryBase {
  tripCount: number;
  avgEcoScore: number | null;
  level: SeverityLevel | null;
  components: EcoComponents;
  totals: EcoTotals;
}

export type SeverityLevel = NonNullable<DriverEcoSummary['level']>;

// The four rollup routes share one query shape; numbers serialise the same as
// their string form, so limit goes in as a number.
type EcoQuery = NonNullable<
  paths['/v1/analytics/ecodriving/drivers']['get']['parameters']['query']
>;

function buildParams(params: EcoScoreParams): EcoQuery {
  return {
    from: params.from,
    to: params.to,
    ...(params.vehicleIds?.length ? { vehicleIds: params.vehicleIds.join(',') } : {}),
    ...(params.driverIds?.length ? { driverIds: params.driverIds.join(',') } : {}),
    ...(params.limit ? { limit: params.limit } : {}),
  };
}

/** Per-driver eco rollup over the range. */
export async function getEcoDrivers(params: EcoScoreParams): Promise<DriversResponse> {
  return request(
    sdk.GET('/v1/analytics/ecodriving/drivers', { params: { query: buildParams(params) } })
  );
}

/** Per-vehicle eco rollup over the range. */
export async function getEcoVehicles(params: EcoScoreParams): Promise<VehiclesResponse> {
  return request(
    sdk.GET('/v1/analytics/ecodriving/vehicles', { params: { query: buildParams(params) } })
  );
}

/** Fleet-wide eco rollup over the range. */
export async function getEcoFleet(params: EcoScoreParams): Promise<FleetResponse> {
  return request(
    sdk.GET('/v1/analytics/ecodriving/fleet', { params: { query: buildParams(params) } })
  );
}

/** Per-trip eco scores over the range (used for the daily trend). */
export async function getEcoTrips(params: EcoScoreParams): Promise<TripsResponse> {
  return request(
    sdk.GET('/v1/analytics/ecodriving/trips', {
      params: { query: buildParams({ ...params, limit: params.limit ?? 1000 }) },
    })
  );
}
