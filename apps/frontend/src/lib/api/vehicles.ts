import type { paths } from '@routly/sdk';
import { request, sdk } from './client';
import { createCrudApi } from './createCrudApi';
import type { VehicleListResponse, VehicleResponse, VehiclesQueryParamsInput } from './types';

/**
 * Pilot for the SDK migration: response types for the vehicles read endpoints
 * come from the generated contract (`openapi.json` via `@routly/sdk`) instead
 * of hand-written interfaces. Hooks and pages are untouched — if a screen
 * reads a field the backend schema omits, `tsc` fails here and the schema
 * (not the screen) gets fixed.
 */
export type { VehicleListResponse } from './types';
export type VehicleDetailSdkResponse =
  paths['/v1/vehicles/{id}']['get']['responses'][200]['content']['application/json'];
type FleetSummarySdkResponse =
  paths['/v1/vehicles/summary']['get']['responses'][200]['content']['application/json'];
/**
 * Vehicle creation input type, mirroring the contract's POST body.
 */
export type VehicleInput =
  paths['/v1/vehicles']['post']['requestBody']['content']['application/json'];

/**
 * Fleet summary response type
 */
export type FleetSummary = FleetSummarySdkResponse;

/**
 * Get fleet summary statistics (optimized for large fleets)
 */
export async function getFleetSummary(range?: {
  from?: string;
  to?: string;
  groupId?: string;
}): Promise<FleetSummary> {
  const params =
    range && (range.from || range.to || range.groupId)
      ? { from: range.from, to: range.to, groupId: range.groupId }
      : undefined;
  return request(sdk.GET('/v1/vehicles/summary', { params: { query: params } }));
}

const vehiclesApi = createCrudApi<
  VehicleListResponse,
  VehicleDetailSdkResponse,
  VehicleInput,
  Partial<VehicleInput>,
  VehiclesQueryParamsInput,
  VehicleResponse
>({ basePath: '/v1/vehicles' });

/**
 * Get paginated list of vehicles with stats
 */
export function getVehicles(params: VehiclesQueryParamsInput = {}): Promise<VehicleListResponse> {
  return vehiclesApi.list(params);
}

/**
 * Get single vehicle by ID with detailed info
 */
export async function getVehicle(id: string): Promise<VehicleDetailSdkResponse> {
  return request(sdk.GET('/v1/vehicles/{id}', { params: { path: { id } } }));
}

/**
 * Create a new vehicle
 */
export function createVehicle(data: VehicleInput): Promise<VehicleResponse> {
  return vehiclesApi.create(data);
}

/**
 * Update a vehicle
 */
export function updateVehicle(id: string, data: Partial<VehicleInput>): Promise<VehicleResponse> {
  return vehiclesApi.update(id, data);
}

/**
 * Delete a vehicle (soft delete)
 */
export function deleteVehicle(id: string): Promise<void> {
  return vehiclesApi.remove(id);
}

export type VehicleTrack =
  paths['/v1/vehicles/{id}/track']['get']['responses'][200]['content']['application/json'];

/** Where the vehicle went over a window, sampled by the server for a map. */
export async function getVehicleTrack(
  id: string,
  range: { from: string; to: string }
): Promise<VehicleTrack> {
  return request(
    sdk.GET('/v1/vehicles/{id}/track', {
      params: { path: { id }, query: { from: range.from, to: range.to, limit: 2000 } },
    })
  );
}
