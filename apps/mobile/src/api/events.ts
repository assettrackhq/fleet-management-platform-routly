import type { EventsQueryParams, NotificationsQueryParams } from '@/types';
import { sdk } from './client';

/**
 * Events and notifications.
 *
 * The date range was sent as `startDate`/`endDate` and unread notifications
 * were asked for with `read=false`; the API takes `from`/`to` and `isRead`, so
 * both filters were dropped on the floor and the screens showed everything.
 */

const startOfToday = (): Date => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start;
};

export const eventsApi = {
  async getAll(params?: EventsQueryParams) {
    return sdk.requestData(sdk.GET('/v1/events', { params: { query: params } }));
  },

  async getById(id: string) {
    return sdk.requestData(sdk.GET('/v1/events/{id}', { params: { path: { id } } }));
  },

  async getByVehicle(vehicleId: string, params?: Omit<EventsQueryParams, 'vehicleId'>) {
    return this.getAll({ ...params, vehicleId });
  },

  async getTodayEvents(params?: Omit<EventsQueryParams, 'from' | 'to'>) {
    return this.getAll({
      ...params,
      from: startOfToday().toISOString(),
      to: new Date().toISOString(),
    });
  },
};

export const notificationsApi = {
  async getAll(params?: NotificationsQueryParams) {
    return sdk.requestData(sdk.GET('/v1/notifications', { params: { query: params } }));
  },

  async getUnread() {
    return this.getAll({ isRead: false });
  },

  async getUnreadCount() {
    return sdk.requestData(sdk.GET('/v1/notifications/unread-count'));
  },

  /** Answers with the id and read state, not the whole notification. */
  async markAsRead(id: string) {
    return sdk.requestData(sdk.PATCH('/v1/notifications/{id}/read', { params: { path: { id } } }));
  },

  async markAllAsRead() {
    return sdk.requestData(sdk.POST('/v1/notifications/mark-all-read'));
  },
};
