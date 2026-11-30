import type { paths } from '@routly/sdk';

export type FleetLiveResponse =
  paths['/v1/fleet/live']['get']['responses'][200]['content']['application/json'];
export type AlertsResponse =
  paths['/v1/alerts']['get']['responses'][200]['content']['application/json'];
export type KpiBoardResponse =
  paths['/v1/kpi-cards']['get']['responses'][200]['content']['application/json'];
export type ActivitiesResponse =
  paths['/v1/activities']['get']['responses'][200]['content']['application/json'];
export type ActivitySummaryResponse =
  paths['/v1/activities/summary']['get']['responses'][200]['content']['application/json'];
export type DriverAssignmentsResponse =
  paths['/v1/driver-assignments']['get']['responses'][200]['content']['application/json'];
export type AccumulatorsResponse =
  paths['/v1/vehicles/{id}/accumulators']['get']['responses'][200]['content']['application/json'];
export type VehicleResponse =
  paths['/v1/vehicles']['post']['responses'][201]['content']['application/json'];

export type VehicleListResponse =
  paths['/v1/vehicles']['get']['responses'][200]['content']['application/json'];
export type VehicleDetailResponse =
  paths['/v1/vehicles/{id}']['get']['responses'][200]['content']['application/json'];
export type FleetSummaryResponse =
  paths['/v1/vehicles/summary']['get']['responses'][200]['content']['application/json'];
export type VehicleTrackResponse =
  paths['/v1/vehicles/{id}/track']['get']['responses'][200]['content']['application/json'];
export type TripDetailResponse =
  paths['/v1/trips/{id}']['get']['responses'][200]['content']['application/json'];
export type DriversResponse =
  paths['/v1/drivers']['get']['responses'][200]['content']['application/json'];

export function present<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`demo fixture without ${what}`);
  return value;
}

export function fail(what: string): never {
  throw new Error(`demo fixture without ${what}`);
}
