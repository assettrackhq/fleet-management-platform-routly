import type { paths } from '@routly/sdk';
import type { CreateEventTypeConfig, UpdateEventTypeConfig } from '@routly/shared';
import { request, sdk } from './client';
import { createCrudApi } from './createCrudApi';
import type { EventTypeConfigResponse } from './types';

export type EventTypeListResponse =
  paths['/v1/event-types']['get']['responses'][200]['content']['application/json'];
export type EventTypeWithCategory =
  paths['/v1/admin/event-types/{slug}']['get']['responses'][200]['content']['application/json'];

/**
 * Query params for event types.
 * NOTE: stays hand-written — the contract documents only a subset of these
 * filters while callers send page/limit/triggerType/severity.
 */
export interface EventTypesQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  domain?: string;
  triggerType?: string;
  severity?: string;
  isActive?: boolean;
}

// List is served from the public `/v1/event-types` path while single-item reads
// and writes go through the admin path `/v1/admin/event-types`.
const eventTypesApi = createCrudApi<
  EventTypeListResponse,
  EventTypeWithCategory,
  CreateEventTypeConfig,
  UpdateEventTypeConfig,
  EventTypesQueryParams,
  EventTypeConfigResponse
>({
  basePath: '/v1/event-types',
  itemBasePath: '/v1/admin/event-types',
  writeBasePath: '/v1/admin/event-types',
});

/**
 * Get paginated list of event types (public endpoint - read only)
 */
export function getEventTypes(params: EventTypesQueryParams = {}): Promise<EventTypeListResponse> {
  return eventTypesApi.list(params);
}

/**
 * Get single event type by slug
 */
export function getEventType(slug: string): Promise<EventTypeWithCategory> {
  return eventTypesApi.get(slug);
}

/**
 * Create a new event type
 */
export function createEventType(data: CreateEventTypeConfig): Promise<EventTypeConfigResponse> {
  return eventTypesApi.create(data);
}

/**
 * Update an event type
 */
export function updateEventType(
  id: string,
  data: UpdateEventTypeConfig
): Promise<EventTypeConfigResponse> {
  return eventTypesApi.update(id, data);
}

/** Drop this organization's display override of a system type. */
export function resetEventTypeDisplay(id: string): Promise<EventTypeWithCategory> {
  return request(
    sdk.DELETE('/v1/admin/event-types/{id}/display-override', { params: { path: { id } } })
  );
}

/**
 * Delete an event type
 */
export function deleteEventType(id: string): Promise<void> {
  return eventTypesApi.remove(id);
}

export type SensorTypesInUse =
  paths['/v1/admin/sensor-types']['get']['responses'][200]['content']['application/json']['data'];

/** The sensor types the organization's units carry, for an event type's Output tab. */
export async function getSensorTypesInUse(): Promise<SensorTypesInUse> {
  const body = await request(sdk.GET('/v1/admin/sensor-types'));
  return body.data;
}
