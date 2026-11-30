import type { TripsQueryParams, UpdateTripParams } from '@/types';
import { sdk } from './client';

/**
 * The trip endpoints.
 *
 * The range was sent as `startDate`/`endDate`, which the API ignores — it takes
 * `from` and `to`, so every "today" filter silently returned all trips ever
 * recorded. There is also no `includeRoute` flag: the detail endpoint always
 * carries the track.
 */

const startOfToday = (): Date => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start;
};

export const tripsApi = {
  async getAll(params?: TripsQueryParams) {
    return sdk.requestData(sdk.GET('/v1/trips', { params: { query: params } }));
  },

  /** The detail response, track and expenses included. */
  async getById(id: string) {
    return sdk.requestData(sdk.GET('/v1/trips/{id}', { params: { path: { id } } }));
  },

  /** Classification, category and tags. */
  async update(id: string, data: UpdateTripParams) {
    return sdk.requestData(sdk.PATCH('/v1/trips/{id}', { params: { path: { id } }, body: data }));
  },

  async getByVehicle(vehicleId: string, params?: Omit<TripsQueryParams, 'vehicleId'>) {
    return this.getAll({ ...params, vehicleId });
  },

  async getTodayTrips(params?: Omit<TripsQueryParams, 'from' | 'to'>) {
    return this.getAll({
      ...params,
      from: startOfToday().toISOString(),
      to: new Date().toISOString(),
    });
  },

  async getSummary(from: string, to: string, vehicleId?: string) {
    return sdk.requestData(
      sdk.GET('/v1/trips/summary', { params: { query: { from, to, vehicleId } } })
    );
  },
};
