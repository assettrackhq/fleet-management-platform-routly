import { useQuery } from '@tanstack/react-query';
import { geofencesApi } from '@/api';
import { COLLECTION_PAGE_SIZE } from '@/api/paging';

const geofenceKeys = {
  all: ['geofences'] as const,
  list: () => [...geofenceKeys.all, 'list'] as const,
  detail: (id: string) => [...geofenceKeys.all, 'detail', id] as const,
  events: (id: string) => [...geofenceKeys.detail(id), 'events'] as const,
  visits: (id: string) => [...geofenceKeys.detail(id), 'visits'] as const,
};

/**
 * Every zone, in one page.
 *
 * The map draws all of them at once, so paging through them would only mean
 * drawing part of the answer. A fleet with more zones than this has a problem
 * the phone is not going to solve.
 *
 * The ceiling is the API's page limit rather than a design choice, and it is
 * now a thousand: paging here would mean paging the map layer too, which waits
 * until somebody has more zones than that.
 */
export function useGeofences(enabled = true) {
  return useQuery({
    queryKey: geofenceKeys.list(),
    queryFn: () => geofencesApi.getAll({ limit: COLLECTION_PAGE_SIZE }),
    staleTime: 10 * 60 * 1000,
    enabled,
  });
}

export function useGeofence(id: string) {
  return useQuery({
    queryKey: geofenceKeys.detail(id),
    queryFn: () => geofencesApi.getById(id),
    enabled: !!id,
  });
}

export function useGeofenceEvents(id: string) {
  return useQuery({
    queryKey: geofenceKeys.events(id),
    queryFn: () => geofencesApi.getEvents(id, { limit: 20 }),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useGeofenceVisits(id: string) {
  return useQuery({
    queryKey: geofenceKeys.visits(id),
    queryFn: () => geofencesApi.getVisits(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}
