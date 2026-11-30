import type { paths } from '@routly/sdk';

export type GeofenceListResponse =
  paths['/v1/geofences']['get']['responses'][200]['content']['application/json'];
export type GeofenceGroupsListResponse =
  paths['/v1/geofences/groups']['get']['responses'][200]['content']['application/json'];
/**
 * Geofence Group from API
 */
export type GeofenceGroupResponse = GeofenceGroupsListResponse['data'][number];

/**
 * Geofence from API
 */
export type GeofenceResponse = GeofenceListResponse['data'][number];

/**
 * Geofence with vehicles (detail view)
 */
export type GeofenceDetailResponse =
  paths['/v1/geofences/{id}']['get']['responses'][200]['content']['application/json'];

export type GeofencesQueryParams = NonNullable<
  paths['/v1/geofences']['get']['parameters']['query']
>;

export type GeofenceInput =
  paths['/v1/geofences']['post']['requestBody']['content']['application/json'];

export type GeofenceGroupInput =
  paths['/v1/geofences/groups']['post']['requestBody']['content']['application/json'];
