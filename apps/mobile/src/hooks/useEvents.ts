import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventsApi, notificationsApi } from '@/api';
import { POLL, STALE } from '@/lib/polling';
import type { EventsQueryParams, NotificationsQueryParams } from '@/types';

// Query keys
export const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  list: (params?: EventsQueryParams) => [...eventKeys.lists(), params] as const,
};

const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (params?: NotificationsQueryParams) => [...notificationKeys.lists(), params] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
};

/**
 * The events list.
 *
 * `enabled` rather than a conditional call: native tabs mount every screen at
 * launch, so the timeline's query ran on a tab nobody had opened. It also
 * stands in for "the filter excludes everything" — a params object that asks
 * for no types has to fetch nothing, and leaving the params off instead would
 * fetch every type there is, which is the opposite.
 */
export function useEvents(params?: EventsQueryParams, enabled = true) {
  return useQuery({
    queryKey: eventKeys.list(params),
    queryFn: () => eventsApi.getAll(params),
    staleTime: STALE.notifications,
    enabled,
  });
}

// Vehicle events hook
export function useVehicleEvents(vehicleId: string, params?: Omit<EventsQueryParams, 'vehicleId'>) {
  return useQuery({
    queryKey: eventKeys.list({ ...params, vehicleId }),
    queryFn: () => eventsApi.getByVehicle(vehicleId, params),
    enabled: !!vehicleId,
    staleTime: STALE.notifications,
  });
}

// Notifications feed: keyset pages, newest first; the next page follows `nextCursor`.
export function useNotifications(params?: Omit<NotificationsQueryParams, 'cursor'>) {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(params),
    queryFn: ({ pageParam }) => notificationsApi.getAll({ ...params, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: STALE.notifications,
    refetchInterval: POLL.notifications,
  });
}

// Unread count hook
export function useUnreadCount() {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: () => notificationsApi.getUnreadCount(),
    staleTime: STALE.notifications,
    // Twice as often as the feed: this is the number that tells someone the
    // feed is worth opening, and it is one integer over the wire.
    refetchInterval: POLL.unreadCount,
  });
}

// Mark as read mutation
export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

// Mark all as read mutation
export function useMarkAllAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
