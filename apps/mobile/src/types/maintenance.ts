import type { MaintenanceCostsResponse, MaintenancePlan } from './api';

export type { MaintenanceAttachment, MaintenancePlan, MaintenanceRecord } from './api';

/**
 * Maintenance, as `/v1/maintenance/*` describes it.
 *
 * Response shapes come from the generated contract (`openapi.json` via
 * `@routly/sdk`), the same arrangement `types/driving.ts` uses for the
 * analytics endpoints. Request payloads are hand-written: the contract's
 * request bodies are inline schemas the SDK does not name, and the client
 * translates the query filters the same way `driving.ts` does.
 */

export type MaintenancePlanStatus = MaintenancePlan['status'];

export type MaintenanceLeg = MaintenancePlan['legs'][number];

/** `GET /v1/maintenance/costs` — spend per vehicle and period. */

export type MaintenanceCostRow = MaintenanceCostsResponse['rows'][number];

export interface MaintenanceCostsParams {
  from: string;
  to: string;
  vehicleId?: string;
}

// NOTE: kept hand-written — callers pass arrays while the server takes
// comma-joined strings, so the api layer translates between the two.
export interface VehiclePlansParams {
  vehicleId?: string;
  status?: MaintenancePlanStatus[];
  includeDisabled?: boolean;
}

export interface MaintenanceRecordsParams {
  vehicleId?: string;
  planId?: string;
  vendor?: string;
  from?: string;
  to?: string;
  limit?: number;
  /** The `nextCursor` of the page before; the screens read the latest rows only and never page. */
  cursor?: string;
}

/** `POST /v1/maintenance/records` — items are desktop-only. */
export interface LogMaintenanceRecord {
  vehicleId: string;
  name: string;
  performedAt: string;
  planId?: string | null;
  odometerKm?: number | null;
  engineHours?: number | null;
  cost?: number | null;
  currency?: string;
  vendor?: string | null;
  notes?: string | null;
  location?: string | null;
}

export type UpdateMaintenanceRecord = Partial<
  Pick<
    LogMaintenanceRecord,
    | 'name'
    | 'performedAt'
    | 'planId'
    | 'odometerKm'
    | 'engineHours'
    | 'cost'
    | 'currency'
    | 'vendor'
    | 'notes'
    | 'location'
  >
>;

/** `POST /v1/maintenance/plans/:id/complete` — closing a plan from the field. */
export interface CompleteMaintenancePlan {
  performedAt?: string;
  odometerKm?: number | null;
  engineHours?: number | null;
  cost?: number | null;
  currency?: string;
  vendor?: string | null;
  notes?: string | null;
}

/** A photo or receipt the reader attaches to a record. */
export interface MaintenanceUpload {
  uri: string;
  name: string;
  mimeType: string;
}
