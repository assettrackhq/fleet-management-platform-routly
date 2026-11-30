import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/**
 * Driving Score API client for `/v1/analytics/driving/*`.
 *
 * Mirrors `lib/api/ecodriving.ts`: callers pass arrays while the server takes
 * comma-joined strings, so `buildParams` translates between the two. Shapes
 * come from `@routly/sdk` paths — never hand-written wire shapes.
 */

export interface DrivingParams {
  from: string;
  to: string;
  by?: 'driver' | 'vehicle' | 'fleet';
  vehicleIds?: string[];
  driverIds?: string[];
  criteria?: string[];
  tiers?: number[];
}

export interface DrivingViolationsParams extends DrivingParams {
  severity?: string[];
  minValue?: number;
  limit?: number;
  cursor?: string;
}

export type DrivingSummaryResponse =
  paths['/v1/analytics/driving/summary']['get']['responses'][200]['content']['application/json'];

export type DrivingSummaryRow = DrivingSummaryResponse['rows'][number];

export type DrivingLevel = NonNullable<DrivingSummaryRow['level']>;

export type DrivingCriterionInfo = DrivingSummaryResponse['criteria'][number];

export type DrivingDailyResponse =
  paths['/v1/analytics/driving/daily']['get']['responses'][200]['content']['application/json'];

export type DrivingDay = DrivingDailyResponse['days'][number];

export type DrivingViolationsResponse =
  paths['/v1/analytics/driving/violations']['get']['responses'][200]['content']['application/json'];

export type DrivingViolation = DrivingViolationsResponse['rows'][number];

export type DrivingMapResponse =
  paths['/v1/analytics/driving/violations/map']['get']['responses'][200]['content']['application/json'];

export type DrivingPin = DrivingMapResponse['pins'][number];

export type TripDrivingScoreResponse =
  paths['/v1/trips/{id}/driving-score']['get']['responses'][200]['content']['application/json'];

type SummaryQuery = NonNullable<
  paths['/v1/analytics/driving/summary']['get']['parameters']['query']
>;

type ViolationsQuery = NonNullable<
  paths['/v1/analytics/driving/violations']['get']['parameters']['query']
>;

function buildBase(params: DrivingParams) {
  return {
    from: params.from,
    to: params.to,
    ...(params.vehicleIds?.length ? { vehicleIds: params.vehicleIds.join(',') } : {}),
    ...(params.driverIds?.length ? { driverIds: params.driverIds.join(',') } : {}),
    ...(params.criteria?.length ? { criteria: params.criteria.join(',') } : {}),
    ...(params.tiers?.length ? { tiers: params.tiers.join(',') } : {}),
  };
}

function buildSummaryParams(params: DrivingParams): SummaryQuery {
  return { ...buildBase(params), ...(params.by ? { by: params.by } : {}) };
}

function buildViolationsParams(params: DrivingViolationsParams): ViolationsQuery {
  return {
    ...buildBase(params),
    ...(params.severity?.length ? { severity: params.severity.join(',') } : {}),
    ...(params.minValue !== undefined ? { minValue: params.minValue } : {}),
    ...(params.limit !== undefined ? { limit: params.limit } : {}),
    ...(params.cursor ? { cursor: params.cursor } : {}),
  };
}

/** Per-object Driving Score rollup (one call per `by` mode). */
export async function getDrivingSummary(params: DrivingParams): Promise<DrivingSummaryResponse> {
  return request(
    sdk.GET('/v1/analytics/driving/summary', { params: { query: buildSummaryParams(params) } })
  );
}

/** Per-day score and lost points by criterion, in the org timezone. */
export async function getDrivingDaily(
  params: Omit<DrivingParams, 'by'>
): Promise<DrivingDailyResponse> {
  return request(sdk.GET('/v1/analytics/driving/daily', { params: { query: buildBase(params) } }));
}

/** Violation feed, newest first; `cursor` is opaque — pass it back verbatim. */
export async function getDrivingViolations(
  params: DrivingViolationsParams
): Promise<DrivingViolationsResponse> {
  return request(
    sdk.GET('/v1/analytics/driving/violations', {
      params: { query: buildViolationsParams(params) },
    })
  );
}

/** Clustered violation pins for the map (follow-up UI; client only). */
export async function getDrivingMap(
  params: Omit<DrivingViolationsParams, 'severity' | 'minValue' | 'limit' | 'cursor'>
): Promise<DrivingMapResponse> {
  return request(
    sdk.GET('/v1/analytics/driving/violations/map', { params: { query: buildBase(params) } })
  );
}

/** One trip's Driving Score, by the trip's own mileage. */
export async function getTripDrivingScore(tripId: string): Promise<TripDrivingScoreResponse> {
  return request(sdk.GET('/v1/trips/{id}/driving-score', { params: { path: { id: tripId } } }));
}
