import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';
import { createCrudApi } from './createCrudApi';

export type DriverListResponse =
  paths['/v1/drivers']['get']['responses'][200]['content']['application/json'];
/** One row of the drivers table: the list item carries its vehicle count. */
export type DriverRow = DriverListResponse['data'][number];
export type DriverResponse =
  paths['/v1/drivers']['post']['responses'][201]['content']['application/json'];
export type DriverDetailResponse =
  paths['/v1/drivers/{id}']['get']['responses'][200]['content']['application/json'];
export type AssignDriverResponse =
  paths['/v1/vehicles/{id}/driver']['post']['responses'][200]['content']['application/json'];
export type OverrideTripDriverResponse =
  paths['/v1/trips/{id}/driver']['patch']['responses'][200]['content']['application/json'];

export type DriversQueryParams = NonNullable<paths['/v1/drivers']['get']['parameters']['query']>;

export type DriverInput =
  paths['/v1/drivers']['post']['requestBody']['content']['application/json'];

const driversApi = createCrudApi<
  DriverListResponse,
  DriverDetailResponse,
  DriverInput,
  Partial<DriverInput>,
  DriversQueryParams,
  DriverResponse
>({ basePath: '/v1/drivers' });

/**
 * Get paginated list of drivers
 */
export function getDrivers(params: DriversQueryParams = {}): Promise<DriverListResponse> {
  return driversApi.list(params);
}

/**
 * Get single driver by ID with vehicles
 */
export function getDriver(id: string): Promise<DriverDetailResponse> {
  return driversApi.get(id);
}

/**
 * Create a new driver
 */
export function createDriver(data: DriverInput): Promise<DriverResponse> {
  return driversApi.create(data);
}

/**
 * Update a driver
 */
export function updateDriver(id: string, data: Partial<DriverInput>): Promise<DriverResponse> {
  return driversApi.update(id, data);
}

/**
 * Delete a driver (soft delete)
 */
export function deleteDriver(id: string): Promise<void> {
  return driversApi.remove(id);
}

/**
 * Assign driver to vehicle
 */
export function assignDriverToVehicle(
  vehicleId: string,
  driverId: string
): Promise<AssignDriverResponse> {
  return request(
    sdk.POST('/v1/vehicles/{id}/driver', {
      params: { path: { id: vehicleId } },
      body: { driverId },
    })
  );
}

/**
 * Unassign driver from vehicle
 */
export function unassignDriverFromVehicle(vehicleId: string): Promise<void> {
  return requestEmpty(
    sdk.DELETE('/v1/vehicles/{id}/driver', { params: { path: { id: vehicleId } } })
  );
}

/**
 * Override trip driver
 */
export function overrideTripDriver(
  tripId: string,
  driverId: string | null
): Promise<OverrideTripDriverResponse> {
  return request(
    sdk.PATCH('/v1/trips/{id}/driver', {
      params: { path: { id: tripId } },
      body: { driverId },
    })
  );
}

export type DriverAssignmentsQuery = NonNullable<
  paths['/v1/driver-assignments']['get']['parameters']['query']
>;
/** One interval of who drove what; open while `endedAt` is null. */
export type DriverAssignment =
  paths['/v1/driver-assignments']['get']['responses'][200]['content']['application/json']['data'][number];

/**
 * Assignment history, newest first
 */
export async function getDriverAssignments(
  params: DriverAssignmentsQuery
): Promise<DriverAssignment[]> {
  const response = await request(sdk.GET('/v1/driver-assignments', { params: { query: params } }));
  return response.data;
}
