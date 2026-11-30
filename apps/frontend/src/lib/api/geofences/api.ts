import { createCrudApi } from '../createCrudApi';
import type {
  GeofenceDetailResponse,
  GeofenceGroupInput,
  GeofenceGroupResponse,
  GeofenceGroupsListResponse,
  GeofenceInput,
  GeofenceListResponse,
  GeofencesQueryParams,
} from './types';

// ============================================
// Geofence CRUD
// ============================================

const geofencesApi = createCrudApi<
  GeofenceListResponse,
  GeofenceDetailResponse,
  GeofenceInput,
  Partial<GeofenceInput>,
  GeofencesQueryParams
>({ basePath: '/v1/geofences' });

export function getGeofences(params: GeofencesQueryParams = {}): Promise<GeofenceListResponse> {
  return geofencesApi.list(params);
}

export function getGeofence(id: string): Promise<GeofenceDetailResponse> {
  return geofencesApi.get(id);
}

export function createGeofence(data: GeofenceInput): Promise<GeofenceDetailResponse> {
  return geofencesApi.create(data);
}

export function updateGeofence(
  id: string,
  data: Partial<GeofenceInput>
): Promise<GeofenceDetailResponse> {
  return geofencesApi.update(id, data);
}

export function deleteGeofence(id: string): Promise<void> {
  return geofencesApi.remove(id);
}

// ============================================
// Geofence Groups
// ============================================

// Group list returns a `{ data }` envelope and has no single-item GET, so only
// the create/update/remove writes are factored out.
const geofenceGroupsApi = createCrudApi<
  GeofenceGroupsListResponse,
  GeofenceGroupResponse,
  GeofenceGroupInput,
  Partial<GeofenceGroupInput>,
  void,
  GeofenceGroupResponse
>({ basePath: '/v1/geofences/groups' });

export function getGeofenceGroups(): Promise<GeofenceGroupsListResponse> {
  return geofenceGroupsApi.list();
}

// ============================================
// Utility
// ============================================
