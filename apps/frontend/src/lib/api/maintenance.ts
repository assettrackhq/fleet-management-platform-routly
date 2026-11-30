import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';

/**
 * Service plans and the work that has been done.
 *
 * The API talks in kilometres, engine hours and days; the backend stores metres
 * and seconds and converts at its own boundary, so nothing here has to know
 * that. `status` is computed per request rather than stored — a plan comes due
 * because a truck drove, not because a row was written.
 */

export type MaintenanceStatus = 'OK' | 'DUE_SOON' | 'OVERDUE';
type MaintenancePlansResponse =
  paths['/v1/maintenance/plans']['get']['responses'][200]['content']['application/json'];

export type MaintenancePlanView = MaintenancePlansResponse['data'][number];

export type MaintenanceLeg = MaintenancePlanView['legs'][number];

type MaintenanceRecordsResponse =
  paths['/v1/maintenance/records']['get']['responses'][200]['content']['application/json'];

export type MaintenanceRecordView = MaintenanceRecordsResponse['data'][number];

export type MaintenanceAttachment = MaintenanceRecordView['attachments'][number];

export type PlanInput =
  paths['/v1/maintenance/plans']['post']['requestBody']['content']['application/json'];

export type BulkPlanInput =
  paths['/v1/maintenance/plans/bulk']['post']['requestBody']['content']['application/json'];

export type BulkPlanResult =
  paths['/v1/maintenance/plans/bulk']['post']['responses'][201]['content']['application/json'];

export type PlanFilters = NonNullable<paths['/v1/maintenance/plans']['get']['parameters']['query']>;

export type MaintenanceSummary =
  paths['/v1/maintenance/summary']['get']['responses'][200]['content']['application/json'];

export type SummaryQuery = NonNullable<
  paths['/v1/maintenance/summary']['get']['parameters']['query']
>;

/** Counters, the worst standings and the latest rows, in one call. */
export async function getMaintenanceSummary(query: SummaryQuery = {}): Promise<MaintenanceSummary> {
  return request(sdk.GET('/v1/maintenance/summary', { params: { query } }));
}

export async function getMaintenancePlans(
  filters: PlanFilters = {}
): Promise<MaintenancePlanView[]> {
  const response = await request(
    sdk.GET('/v1/maintenance/plans', {
      params: {
        query: {
          ...(filters.vehicleId ? { vehicleId: filters.vehicleId } : {}),
          ...(filters.status?.length ? { status: filters.status } : {}),
          ...(filters.includeDisabled ? { includeDisabled: true } : {}),
        },
      },
    })
  );
  return response.data;
}

export async function createMaintenancePlan(input: PlanInput): Promise<MaintenancePlanView> {
  return request(sdk.POST('/v1/maintenance/plans', { body: input }));
}

export async function createBulkMaintenancePlans(input: BulkPlanInput): Promise<BulkPlanResult> {
  return request(sdk.POST('/v1/maintenance/plans/bulk', { body: input }));
}

export async function updateMaintenancePlan(
  id: string,
  input: Partial<PlanInput>
): Promise<MaintenancePlanView> {
  return request(
    sdk.PATCH('/v1/maintenance/plans/{id}', { params: { path: { id } }, body: input })
  );
}

export async function deleteMaintenancePlan(id: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/maintenance/plans/{id}', { params: { path: { id } } }));
}
