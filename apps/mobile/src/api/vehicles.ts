import type { VehiclesQueryParams, VehicleTrackParams } from '@/types';
import { sdk } from './client';
import { fetchEveryPage } from './paging';

/**
 * The vehicle endpoints.
 *
 * Two of these calls could never have worked: the track was requested with
 * `startDate`/`endDate` where the API takes `from`/`to`, and `/stats` is an
 * endpoint that does not exist — the day's figures come back on the vehicle
 * itself, as `todayStats`.
 */

const startOfToday = (): Date => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start;
};

export const vehiclesApi = {
  /** Fleet-wide counts and today's totals, in one query. */
  async getSummary() {
    return sdk.requestData(sdk.GET('/v1/vehicles/summary'));
  },

  async getAll(params?: VehiclesQueryParams) {
    return sdk.requestData(sdk.GET('/v1/vehicles', { params: { query: params } }));
  },

  /**
   * The whole fleet, however many pages that takes.
   *
   * The fleet screen draws every vehicle on the map and does its filtering and
   * its status counts in memory, so a page of it is not a smaller version of
   * the answer — it is a wrong one. Asking for a single page of 100 against a
   * fleet of 109 left nine vehicles off the map and reported the fleet as
   * "All 100", which is the kind of wrong that looks right.
   */
  async getEvery(params?: VehiclesQueryParams) {
    return fetchEveryPage((page, limit) => this.getAll({ ...params, page, limit }));
  },

  async getById(id: string) {
    return sdk.requestData(sdk.GET('/v1/vehicles/{id}', { params: { path: { id } } }));
  },

  async getTrack(id: string, params: VehicleTrackParams) {
    return sdk.requestData(
      sdk.GET('/v1/vehicles/{id}/track', { params: { path: { id }, query: params } })
    );
  },

  /** Today's track, from midnight local time. */
  async getTodayTrack(id: string) {
    return this.getTrack(id, {
      from: startOfToday().toISOString(),
      to: new Date().toISOString(),
    });
  },
};
