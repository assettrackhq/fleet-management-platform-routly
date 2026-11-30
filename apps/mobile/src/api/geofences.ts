import { sdk } from './client';

/**
 * Zones.
 *
 * Read-only: drawing a polygon accurately on a phone is worse than not
 * offering it, so creating and editing stay in the web app. What a phone is
 * good for is the opposite question — which zone is this, and who has been in
 * it.
 */

/** As on the web zone card. */
const VISIT_WINDOW_DAYS = 7;

export const geofencesApi = {
  async getAll(params?: { page?: number; limit?: number }) {
    return sdk.requestData(sdk.GET('/v1/geofences', { params: { query: { ...params } } }));
  },

  async getById(id: string) {
    return sdk.requestData(sdk.GET('/v1/geofences/{id}', { params: { path: { id } } }));
  },

  async getEvents(id: string, params?: { page?: number; limit?: number }) {
    return sdk.requestData(
      sdk.GET('/v1/geofences/{id}/events', { params: { path: { id }, query: { ...params } } })
    );
  },

  /**
   * Stays over the last week, most recent first — the window the web card
   * uses. The route requires `from` and `to`; without them every call was a
   * 400 and the zone screen never had a visit to show.
   */
  async getVisits(id: string) {
    const to = new Date();
    const from = new Date(to.getTime() - VISIT_WINDOW_DAYS * 24 * 60 * 60 * 1000);
    return sdk.requestData(
      sdk.GET('/v1/geofences/{id}/visits', {
        params: {
          path: { id },
          query: { from: from.toISOString(), to: to.toISOString(), limit: 200 },
        },
      })
    );
  },
};
