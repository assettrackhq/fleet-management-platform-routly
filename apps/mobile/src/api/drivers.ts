import type { DriversQuery } from '@/types';
import { sdk } from './client';
import { fetchEveryPage } from './paging';

/**
 * Drivers.
 *
 * Read-only here on purpose: an account and its details are managed in the web
 * app, and a phone's job with a driver is to find them and call them.
 */

export const driversApi = {
  async getAll(params?: DriversQuery) {
    return sdk.requestData(sdk.GET('/v1/drivers', { params: { query: { ...params } } }));
  },

  /** The whole roster, for the screen that filters it in memory. */
  async getEvery(params?: DriversQuery) {
    return fetchEveryPage((page, limit) => this.getAll({ ...params, page, limit }));
  },

  async getById(id: string) {
    return sdk.requestData(sdk.GET('/v1/drivers/{id}', { params: { path: { id } } }));
  },
};
