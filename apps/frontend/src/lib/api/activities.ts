import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

export type Activity =
  paths['/v1/activities']['get']['responses'][200]['content']['application/json']['data'][number];

export interface ActivitiesQuery {
  vehicleId?: string;
  /** Covers the subtree, as every group filter in this product does. */
  groupId?: string;
  driverId?: string;
  types?: string[];
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  /** True for intervals still open; absent means both. */
  active?: boolean;
  geofenceId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export type ActivitiesResponse =
  paths['/v1/activities']['get']['responses'][200]['content']['application/json'];

export async function getActivities(query: ActivitiesQuery = {}): Promise<ActivitiesResponse> {
  const { types, ...rest } = query;
  return request(
    sdk.GET('/v1/activities', {
      params: { query: { ...rest, types: types?.length ? types.join(',') : undefined } },
    })
  );
}

export type ActivityDetail =
  paths['/v1/activities/{id}']['get']['responses'][200]['content']['application/json'];

/** One activity, for its own page. */
export function getActivity(id: string): Promise<ActivityDetail> {
  return request(sdk.GET('/v1/activities/{id}', { params: { path: { id } } }));
}

export type ActivitiesSummary =
  paths['/v1/activities/summary']['get']['responses'][200]['content']['application/json'];

/** Count and total seconds per interval type, over the same filter as the list. */
export async function getActivitiesSummary(
  query: Omit<ActivitiesQuery, 'page' | 'limit'> = {}
): Promise<ActivitiesSummary> {
  const { types, ...rest } = query;
  return request(
    sdk.GET('/v1/activities/summary', {
      params: { query: { ...rest, types: types?.length ? types.join(',') : undefined } },
    })
  );
}
