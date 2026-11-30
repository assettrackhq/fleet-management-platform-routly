import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/** One vehicle's state now: status, position, every named sensor, and (MANAGER+) the raw last message. */
export type VehicleState =
  paths['/v1/vehicles/{id}/state']['get']['responses'][200]['content']['application/json'];

export type VehicleMessagesQuery =
  paths['/v1/vehicles/{id}/messages']['get']['parameters']['query'];
export type VehicleMessages =
  paths['/v1/vehicles/{id}/messages']['get']['responses'][200]['content']['application/json'];
export type VehicleMessage = VehicleMessages['rows'][number];

export type VehicleSeriesQuery = paths['/v1/vehicles/{id}/series']['get']['parameters']['query'];
export type VehicleSeries =
  paths['/v1/vehicles/{id}/series']['get']['responses'][200]['content']['application/json'];

export function getVehicleState(id: string): Promise<VehicleState> {
  return request(sdk.GET('/v1/vehicles/{id}/state', { params: { path: { id } } }));
}

/** One page of the raw message log, newest first; `page.nextCursor` asks for the next, older one. */
export function getVehicleMessages(
  id: string,
  query: VehicleMessagesQuery
): Promise<VehicleMessages> {
  return request(sdk.GET('/v1/vehicles/{id}/messages', { params: { path: { id }, query } }));
}

/** Bucketed avg/min/max for up to eight keys, oldest first. */
export function getVehicleSeries(id: string, query: VehicleSeriesQuery): Promise<VehicleSeries> {
  return request(sdk.GET('/v1/vehicles/{id}/series', { params: { path: { id }, query } }));
}
