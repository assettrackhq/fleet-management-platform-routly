import type { FuelEventsParams, FuelOverviewParams, FuelTimeseriesParams } from '@/types';
import { sdk } from './client';

/** Fuel analytics. The export endpoints stay on the web, which has a disk. */
export const fuelApi = {
  async getOverview(params: FuelOverviewParams) {
    return sdk.requestData(sdk.GET('/v1/fuel/overview', { params: { query: { ...params } } }));
  },

  async getEvents(params: FuelEventsParams) {
    return sdk.requestData(sdk.GET('/v1/fuel/events', { params: { query: { ...params } } }));
  },

  async getTimeseries(params: FuelTimeseriesParams) {
    return sdk.requestData(sdk.GET('/v1/fuel/timeseries', { params: { query: { ...params } } }));
  },
};
