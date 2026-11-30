import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/** A tracker in the device registry (#109), as the API returns it. */
export type Device =
  paths['/v1/devices']['get']['responses'][200]['content']['application/json']['data'][number];

export type DeviceSaved =
  paths['/v1/devices']['post']['responses'][201]['content']['application/json'];

/** A type in the device catalogue, with the properties its devices carry. */
export type DeviceType =
  paths['/v1/device-types']['get']['responses'][200]['content']['application/json']['data'][number];

export type DevicePropertyDef = DeviceType['propertySchema'][number];

/** What a create or update sends: only the fields that change. */
export type DeviceInput =
  paths['/v1/devices/{id}']['patch']['requestBody']['content']['application/json'];

export function getDeviceTypes() {
  return request(sdk.GET('/v1/device-types'));
}

/** The device installed in a vehicle, or null when it has none. */
export async function getVehicleDevice(vehicleId: string): Promise<Device | null> {
  const { data } = await request(sdk.GET('/v1/devices', { params: { query: { vehicleId } } }));
  return data[0] ?? null;
}

export function createDevice(body: DeviceInput) {
  return request(sdk.POST('/v1/devices', { body }));
}

export function updateDevice(id: string, body: DeviceInput) {
  return request(sdk.PATCH('/v1/devices/{id}', { params: { path: { id } }, body }));
}
