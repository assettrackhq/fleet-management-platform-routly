import type { paths } from '@routly/sdk';
import { request, sdk } from './client';
import type { EventResponse, EventsQueryParamsInput, PaginatedResponse } from './types';

export type EventDetail =
  paths['/v1/events/{id}']['get']['responses'][200]['content']['application/json'];

/** One event (a fuel fill or drain is one too), for its own page. */
export function getEvent(id: string): Promise<EventDetail> {
  return request(sdk.GET('/v1/events/{id}', { params: { path: { id } } }));
}

// EventResponse and its pagination wrapper live in the frozen shared/types
// layer, which narrows the contract's `type: string` to EventType — so the
// SDK payload is bridged back with a cast at the boundary.

/**
 * Get events for a specific vehicle
 */
export async function getVehicleEvents(
  vehicleId: string,
  params: Omit<EventsQueryParamsInput, 'vehicleId'> = {}
): Promise<PaginatedResponse<EventResponse>> {
  const data = await request(
    sdk.GET('/v1/vehicles/{id}/events', {
      params: { path: { id: vehicleId }, query: params },
    })
  );
  return data as PaginatedResponse<EventResponse>;
}
