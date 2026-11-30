import type { EcoScoreParams } from '@/types';
import { sdk } from './client';

/**
 * The id filters go as one comma-joined value rather than as a repeated key,
 * which is what these endpoints read. Sent the other way they are ignored, and
 * an ignored filter is worse than a rejected one: the screen fills with the
 * whole fleet's figures under one driver's name.
 */
function toQuery(params: EcoScoreParams) {
  return {
    from: params.from,
    to: params.to,
    vehicleIds: params.vehicleIds?.length ? params.vehicleIds.join(',') : undefined,
    driverIds: params.driverIds?.length ? params.driverIds.join(',') : undefined,
    limit: params.limit || undefined,
  };
}

/** Driver-behaviour scoring, sliced three ways over the same window. */
export const ecoApi = {
  async getFleet(params: EcoScoreParams) {
    return sdk.requestData(
      sdk.GET('/v1/analytics/ecodriving/fleet', { params: { query: toQuery(params) } })
    );
  },

  async getDrivers(params: EcoScoreParams) {
    return sdk.requestData(
      sdk.GET('/v1/analytics/ecodriving/drivers', { params: { query: toQuery(params) } })
    );
  },

  async getVehicles(params: EcoScoreParams) {
    return sdk.requestData(
      sdk.GET('/v1/analytics/ecodriving/vehicles', { params: { query: toQuery(params) } })
    );
  },
};
