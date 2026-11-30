import type { DrivingDailyParams, DrivingSummaryParams, DrivingViolationsParams } from '@/types';
import { sdk } from './client';

/**
 * The id filters go as one comma-joined value rather than as a repeated key,
 * which is what these endpoints read. Sent the other way they are ignored, and
 * an ignored filter is worse than a rejected one: the screen fills with the
 * whole fleet's figures under one driver's name.
 */
function toQuery(params: DrivingSummaryParams | DrivingViolationsParams) {
  return {
    from: params.from,
    to: params.to,
    vehicleIds: params.vehicleIds?.length ? params.vehicleIds.join(',') : undefined,
    driverIds: params.driverIds?.length ? params.driverIds.join(',') : undefined,
    criteria: params.criteria?.length ? params.criteria.join(',') : undefined,
    ...('by' in params ? { by: params.by } : {}),
    ...('severity' in params ? { severity: params.severity?.join(',') || undefined } : {}),
    ...('minValue' in params ? { minValue: params.minValue } : {}),
    ...('limit' in params ? { limit: params.limit } : {}),
    ...('cursor' in params ? { cursor: params.cursor || undefined } : {}),
  };
}

/** Driving Score rollups over the same window the Efficiency screen looks through. */
export const drivingApi = {
  async getSummary(params: DrivingSummaryParams) {
    return sdk.requestData(
      sdk.GET('/v1/analytics/driving/summary', { params: { query: toQuery(params) } })
    );
  },

  async getDaily(params: DrivingDailyParams) {
    return sdk.requestData(
      sdk.GET('/v1/analytics/driving/daily', { params: { query: toQuery(params) } })
    );
  },

  async getViolations(params: DrivingViolationsParams) {
    return sdk.requestData(
      sdk.GET('/v1/analytics/driving/violations', { params: { query: toQuery(params) } })
    );
  },
};
