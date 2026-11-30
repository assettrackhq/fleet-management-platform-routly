import type { paths } from '@routly/sdk';
import { request, sdk } from './client';
import type { MaintenanceRecordView } from './maintenance';

/**
 * The journal: what was done to a vehicle, and when.
 *
 * Most rows arrive through completing a plan; this is for the rest — the
 * puncture, the tow, the repair nobody scheduled. Writing is open to anyone
 * who can see the vehicle; a USER only their own rows.
 */

export type RecordInput =
  paths['/v1/maintenance/records']['post']['requestBody']['content']['application/json'];

export type RecordPatch =
  paths['/v1/maintenance/records/{id}']['patch']['requestBody']['content']['application/json'];

export type RecordFilters = NonNullable<
  paths['/v1/maintenance/records']['get']['parameters']['query']
>;

export async function getMaintenanceRecords(filters: RecordFilters = {}) {
  const response = await request(
    sdk.GET('/v1/maintenance/records', { params: { query: filters } })
  );
  return response;
}

export async function getMaintenanceRecord(id: string): Promise<MaintenanceRecordView> {
  return request(sdk.GET('/v1/maintenance/records/{id}', { params: { path: { id } } }));
}

export async function createMaintenanceRecord(input: RecordInput): Promise<MaintenanceRecordView> {
  return request(sdk.POST('/v1/maintenance/records', { body: input }));
}

export async function updateMaintenanceRecord(
  id: string,
  input: RecordPatch
): Promise<MaintenanceRecordView> {
  return request(
    sdk.PATCH('/v1/maintenance/records/{id}', { params: { path: { id } }, body: input })
  );
}

export async function bulkDeleteMaintenanceRecords(ids: string[]): Promise<{ deleted: number }> {
  const body = await request(sdk.POST('/v1/maintenance/records/bulk-delete', { body: { ids } }));
  return { deleted: body.deleted ?? 0 };
}
