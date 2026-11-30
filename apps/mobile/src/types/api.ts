import type { paths } from '@routly/sdk';

export type EcoDriversResponse =
  paths['/v1/analytics/ecodriving/drivers']['get']['responses'][200]['content']['application/json'];
export type GenerateReportParams =
  paths['/v1/reports/generate']['post']['requestBody']['content']['application/json'];
type ReportResponse =
  paths['/v1/reports/generate']['post']['responses'][200]['content']['application/json'];
export type Geofence =
  paths['/v1/geofences']['get']['responses'][200]['content']['application/json']['data'][number];
export type DrivingSummaryResponse =
  paths['/v1/analytics/driving/summary']['get']['responses'][200]['content']['application/json'];
export type VehicleTrackParams = NonNullable<
  paths['/v1/vehicles/{id}/track']['get']['parameters']['query']
>;
export type VehiclesQueryParams = NonNullable<paths['/v1/vehicles']['get']['parameters']['query']>;
type VehicleListItem =
  paths['/v1/vehicles']['get']['responses'][200]['content']['application/json']['data'][number];
type VehicleDetail =
  paths['/v1/vehicles/{id}']['get']['responses'][200]['content']['application/json'];
/** Lists and details have different enrichments; shared UI accepts either. */
export type Vehicle = VehicleListItem | VehicleDetail;
export type UpdateTripParams =
  paths['/v1/trips/{id}']['patch']['requestBody']['content']['application/json'];
export type TripsQueryParams = NonNullable<paths['/v1/trips']['get']['parameters']['query']>;
export type MaintenanceCostsResponse =
  paths['/v1/maintenance/costs']['get']['responses'][200]['content']['application/json'];
export type MaintenanceAttachment =
  paths['/v1/maintenance/records/{id}/attachments']['post']['responses'][201]['content']['application/json']['data'][number];
export type MaintenanceRecord =
  paths['/v1/maintenance/records']['get']['responses'][200]['content']['application/json']['data'][number];
export type MaintenancePlan =
  paths['/v1/maintenance/plans']['get']['responses'][200]['content']['application/json']['data'][number];
export type UpdateUserPreferences = NonNullable<
  paths['/v1/users/me/preferences']['patch']['requestBody']
>['content']['application/json'];
export type UserPreferences =
  paths['/v1/users/me/preferences']['get']['responses'][200]['content']['application/json'];
export type User = paths['/v1/users/me']['get']['responses'][200]['content']['application/json'];
export type Event =
  paths['/v1/events']['get']['responses'][200]['content']['application/json']['data'][number];
export type AppNotification =
  paths['/v1/notifications']['get']['responses'][200]['content']['application/json']['data'][number];
export type Driver =
  paths['/v1/drivers/{id}']['get']['responses'][200]['content']['application/json'];
export type GeofenceEvent =
  paths['/v1/geofences/{id}/events']['get']['responses'][200]['content']['application/json']['data'][number];
type VehicleTrack =
  paths['/v1/vehicles/{id}/track']['get']['responses'][200]['content']['application/json'];
export type Trip =
  paths['/v1/trips']['get']['responses'][200]['content']['application/json']['data'][number];
export type TripDetail =
  paths['/v1/trips/{id}']['get']['responses'][200]['content']['application/json'];
type FuelOverviewResponse =
  paths['/v1/fuel/overview']['get']['responses'][200]['content']['application/json'];
type FuelEventsResponse =
  paths['/v1/fuel/events']['get']['responses'][200]['content']['application/json'];
type ReportTemplatesResponse =
  paths['/v1/reports/templates']['get']['responses'][200]['content']['application/json'];
export type TrackPoint = VehicleTrack['points'][number];
export type FuelOverviewRow = FuelOverviewResponse['rows'][number];
export type FuelEventRow = FuelEventsResponse['data'][number];
export type ReportTemplate = ReportTemplatesResponse['data'][number];
export type ReportRow = ReportResponse['rows'][number];
export type TripType = Trip['tripType'];

export type PaginatedResponse<T> = Pick<
  paths['/v1/vehicles']['get']['responses'][200]['content']['application/json'],
  'pagination'
> & { data: T[] };

export type DriverListItem =
  paths['/v1/drivers']['get']['responses'][200]['content']['application/json']['data'][number];
export type GeofenceDetail =
  paths['/v1/geofences/{id}']['get']['responses'][200]['content']['application/json'];
export type VehiclePosition = NonNullable<Vehicle['lastPosition']>;

export type RowGroupBy = GenerateReportParams['rowGroupBy'];
