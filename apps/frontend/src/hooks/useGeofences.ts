import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createGeofence,
  deleteGeofence,
  type GeofenceInput,
  type GeofencesQueryParams,
  getGeofence,
  getGeofenceGroups,
  getGeofences,
  updateGeofence,
} from '@/lib/api';
import { STALE_MEDIUM_MS, STALE_SHORT_MS } from '@/lib/constants';
import { makeCrudKeys } from './queryKeys';

// Query keys factory
const geofenceKeys = {
  ...makeCrudKeys<GeofencesQueryParams>('geofences'),
  groups: () => ['geofences', 'groups'] as const,
};

// ============================================
// Geofence CRUD Hooks
// ============================================

export function useGeofences(params: GeofencesQueryParams = {}) {
  return useQuery({
    queryKey: geofenceKeys.list(params),
    queryFn: () => getGeofences(params),
    placeholderData: keepPreviousData,
    staleTime: STALE_MEDIUM_MS,
  });
}

export function useGeofence(id: string | undefined) {
  return useQuery({
    queryKey: geofenceKeys.detail(id!),
    queryFn: () => getGeofence(id!),
    enabled: !!id,
    staleTime: STALE_SHORT_MS,
  });
}

export function useCreateGeofence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: GeofenceInput) => createGeofence(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: geofenceKeys.lists() });
      queryClient.invalidateQueries({ queryKey: geofenceKeys.groups() });
    },
  });
}

export function useUpdateGeofence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<GeofenceInput> }) =>
      updateGeofence(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: geofenceKeys.lists() });
      queryClient.invalidateQueries({ queryKey: geofenceKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: geofenceKeys.groups() });
    },
  });
}

export function useDeleteGeofence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteGeofence(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: geofenceKeys.lists() });
      queryClient.invalidateQueries({ queryKey: geofenceKeys.groups() });
    },
  });
}

// ============================================
// Geofence Group Hooks
// ============================================

export function useGeofenceGroups() {
  return useQuery({
    queryKey: geofenceKeys.groups(),
    queryFn: getGeofenceGroups,
    staleTime: STALE_MEDIUM_MS,
  });
}
