import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';

/** A unit's sensor (#110), as the API returns it. */
export type UnitSensor =
  paths['/v1/vehicles/{id}/sensors']['get']['responses'][200]['content']['application/json']['data'][number];

export type UnitSensorInput =
  paths['/v1/vehicles/{id}/sensors']['post']['requestBody']['content']['application/json'];

export type UnitSensorPatch =
  paths['/v1/vehicles/{id}/sensors/{sensorId}']['patch']['requestBody']['content']['application/json'];

export type SensorCheck =
  paths['/v1/vehicles/{id}/validate-sensors']['post']['responses'][200]['content']['application/json'];

export function getUnitSensors(vehicleId: string) {
  return request(sdk.GET('/v1/vehicles/{id}/sensors', { params: { path: { id: vehicleId } } }));
}

export function createUnitSensor(vehicleId: string, body: UnitSensorInput) {
  return request(
    sdk.POST('/v1/vehicles/{id}/sensors', { params: { path: { id: vehicleId } }, body })
  );
}

export function updateUnitSensor(vehicleId: string, sensorId: string, body: UnitSensorPatch) {
  return request(
    sdk.PATCH('/v1/vehicles/{id}/sensors/{sensorId}', {
      params: { path: { id: vehicleId, sensorId } },
      body,
    })
  );
}

/** Answered with a 204, so `requestEmpty`: `request` reads an empty body as a failure. */
export function deleteUnitSensor(vehicleId: string, sensorId: string) {
  return requestEmpty(
    sdk.DELETE('/v1/vehicles/{id}/sensors/{sensorId}', {
      params: { path: { id: vehicleId, sensorId } },
    })
  );
}

/** Creates the unit's sensors from a device type's template, replacing what it has. */
export function applySensorTemplate(vehicleId: string, deviceTypeId: string) {
  return request(
    sdk.POST('/v1/vehicles/{id}/sensors/apply-template', {
      params: { path: { id: vehicleId } },
      body: { deviceTypeId, replace: true },
    })
  );
}

/** Removes the unit's own list, empty or not, and puts it back on the shared tracker mapping. */
export function resetUnitSensors(vehicleId: string) {
  return request(
    sdk.POST('/v1/vehicles/{id}/sensors/reset', { params: { path: { id: vehicleId } } })
  );
}

/** Reads a sensor — saved or being edited — from a pasted message or the unit's last ones. */
export function checkUnitSensor(
  vehicleId: string,
  sensor: UnitSensorInput,
  options: { sensorId?: string; message?: Record<string, unknown> } = {}
): Promise<SensorCheck> {
  return request(
    sdk.POST('/v1/vehicles/{id}/validate-sensors', {
      params: { path: { id: vehicleId } },
      body: { sensor, ...options },
    })
  );
}
