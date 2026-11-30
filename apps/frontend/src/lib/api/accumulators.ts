import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/**
 * A vehicle's running totals, in the units a dashboard shows.
 *
 * Kilometres and hours here, metres and seconds everywhere behind the API —
 * the telemetry carries metres and seconds, and arithmetic on them should not
 * go through a unit nobody stores.
 */
export type VehicleAccumulators =
  paths['/v1/vehicles/{id}/accumulators']['get']['responses'][200]['content']['application/json'];

export async function getVehicleAccumulators(vehicleId: string): Promise<VehicleAccumulators> {
  return request(
    sdk.GET('/v1/vehicles/{id}/accumulators', { params: { path: { id: vehicleId } } })
  );
}

export type CalibrateAccumulators =
  paths['/v1/vehicles/{id}/accumulators']['put']['requestBody']['content']['application/json'];

/**
 * Sets a reading to what the dashboard says.
 *
 * Moves an offset rather than the accumulated value: what the system observed
 * is a record, and correcting a dashboard figure is not a claim that those
 * observations were different.
 */
export function calibrateVehicleAccumulators(
  vehicleId: string,
  input: CalibrateAccumulators
): Promise<CalibrateAccumulators> {
  return request(
    sdk.PUT('/v1/vehicles/{id}/accumulators', {
      params: { path: { id: vehicleId } },
      body: input,
    })
  );
}
