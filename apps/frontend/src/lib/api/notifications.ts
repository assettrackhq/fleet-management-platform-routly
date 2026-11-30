import type { paths } from '@routly/sdk';
import { request, sdk } from './client';
import type { CursorResponse } from './types';

/**
 * Notification severity levels
 */
export type NotificationSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

type NotificationsResponse =
  paths['/v1/notifications']['get']['responses'][200]['content']['application/json'];

/**
 * Notification from API
 */
export type NotificationResponse = NotificationsResponse['data'][number];

/**
 * Query params for notifications list
 */
export type NotificationsQueryParams = NonNullable<
  paths['/v1/notifications']['get']['parameters']['query']
>;

/**
 * Mark notification as read response
 */
export type MarkReadResponse =
  paths['/v1/notifications/{id}/read']['patch']['responses'][200]['content']['application/json'];

/**
 * Mark all read response
 */
export type MarkAllReadResponse =
  paths['/v1/notifications/mark-all-read']['post']['responses'][200]['content']['application/json'];

/**
 * Unread count response
 */
export type UnreadCountResponse =
  paths['/v1/notifications/unread-count']['get']['responses'][200]['content']['application/json'];

/**
 * One page of notifications, newest first; pass `nextCursor` as `cursor` for the next
 */
export async function getNotifications(
  params: NotificationsQueryParams = {}
): Promise<CursorResponse<NotificationResponse>> {
  return request(sdk.GET('/v1/notifications', { params: { query: params } }));
}

/**
 * Get unread notifications count
 */
export async function getUnreadCount(): Promise<UnreadCountResponse> {
  return request(sdk.GET('/v1/notifications/unread-count'));
}

/**
 * Mark a notification as read
 */
export async function markAsRead(id: string): Promise<MarkReadResponse> {
  return request(sdk.PATCH('/v1/notifications/{id}/read', { params: { path: { id } } }));
}

/**
 * Mark all notifications as read
 */
export async function markAllAsRead(): Promise<MarkAllReadResponse> {
  return request(sdk.POST('/v1/notifications/mark-all-read'));
}
