import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/**
 * What the fleet spent: totals per vehicle and period, with the parts/labour
 * split and cost per thousand kilometres against the distance driven in the
 * same window. Money stays per currency — one row per vehicle and currency.
 */

type CostsResponse =
  paths['/v1/maintenance/costs']['get']['responses'][200]['content']['application/json'];

export type MaintenanceCostRow = CostsResponse['rows'][number];

export type MaintenanceCosts = CostsResponse;

export type CostsQuery = NonNullable<paths['/v1/maintenance/costs']['get']['parameters']['query']>;

export async function getMaintenanceCosts(query: CostsQuery): Promise<MaintenanceCosts> {
  return request(sdk.GET('/v1/maintenance/costs', { params: { query } }));
}
