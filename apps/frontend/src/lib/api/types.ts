import type { paths } from '@routly/sdk';

// Request types, enums and domain rules remain in shared.
export type {
  CreateReportRunRequest,
  EventResponse,
  EventsQueryParamsInput,
  // Event Types
  EventType,
  ExportFormat,
  ExportReportRequest,
  GenerateReportRequest,
  // API Types
  ReportRow,
  ReportRun,
  ReportRunExportQuery,
  ReportTemplate,
  ReportType,
  RowGroupBy,
  // Vehicle Types
  VehiclesQueryParamsInput,
} from '@routly/shared';

// Re-export schemas for runtime validation
export {
  // Constants
  EventTypes,
} from '@routly/shared';

// These responses are inline in OpenAPI, so the SDK exposes them through paths
// rather than components['schemas']. Keep their aliases at this boundary.
export type VehicleListResponse =
  paths['/v1/vehicles']['get']['responses'][200]['content']['application/json'];
export type VehicleResponse =
  paths['/v1/vehicles']['post']['responses'][201]['content']['application/json'];
export type ReportResponse =
  paths['/v1/reports/generate']['post']['responses'][200]['content']['application/json'];
export type UserPreferencesResponse =
  paths['/v1/users/me/preferences']['get']['responses'][200]['content']['application/json'];
export type ReportRunListResponse =
  paths['/v1/reports/templates/{id}/runs']['get']['responses'][200]['content']['application/json'];
export type EventTypeConfigResponse =
  paths['/v1/admin/event-types']['post']['responses'][201]['content']['application/json'];
/** A keyset page: `nextCursor` is null on the last one. */
export interface CursorResponse<T> {
  data: T[];
  nextCursor: string | null;
}

export type PaginatedResponse<T> = Pick<VehicleListResponse, 'pagination'> & { data: T[] };
