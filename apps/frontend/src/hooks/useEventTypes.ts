import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createEventType,
  deleteEventType,
  type EventTypesQueryParams,
  getEventType,
  getEventTypes,
  getSensorTypesInUse,
  resetEventTypeDisplay,
  updateEventType,
} from '@/lib/api';
import { createCrudHooks } from './createCrudHooks';
import { makeCrudKeys } from './queryKeys';

// Query keys factory
const eventTypeKeys = {
  ...makeCrudKeys<EventTypesQueryParams>('eventTypes'),
  sensorTypes: () => ['eventTypes', 'sensorTypes'] as const,
};

const eventTypesCrud = createCrudHooks({
  keys: eventTypeKeys,
  listFn: getEventTypes,
  detailFn: getEventType,
  createFn: createEventType,
  updateFn: updateEventType,
  deleteFn: deleteEventType,
  listOptions: { staleTime: 30 * 1000 },
  detailOptions: { staleTime: 30 * 1000 },
  invalidate: {
    onCreate: [eventTypeKeys.lists()],
    onUpdate: [eventTypeKeys.lists(), eventTypeKeys.details()],
    onDelete: [eventTypeKeys.lists()],
  },
});

/**
 * Hook to fetch event types with optional filtering
 */
export function useEventTypes(params: EventTypesQueryParams = {}) {
  return eventTypesCrud.useList(params);
}

/**
 * Hook to create an event type
 */
export function useCreateEventType() {
  return eventTypesCrud.useCreate();
}

/**
 * Hook to update an event type
 */
export function useUpdateEventType() {
  return eventTypesCrud.useUpdate();
}

/**
 * Hook to delete an event type
 */
export function useDeleteEventType() {
  return eventTypesCrud.useDelete();
}

/** Hook to reset an organization's display of a system event type to the default */
export function useResetEventTypeDisplay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => resetEventTypeDisplay(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: eventTypeKeys.lists() });
      queryClient.invalidateQueries({ queryKey: eventTypeKeys.details() });
    },
  });
}

/** The sensor types the organization's units carry: what an Output tab can capture. */
/** `enabled` is false for a role the endpoint refuses (it is admin-only). */
export function useSensorTypesInUse(enabled = true) {
  return useQuery({
    enabled,
    queryKey: eventTypeKeys.sensorTypes(),
    queryFn: getSensorTypesInUse,
    staleTime: 5 * 60 * 1000,
  });
}
