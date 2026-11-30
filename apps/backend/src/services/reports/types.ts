import type { DrivingScoreReport, ViolationsReport } from './drivingTypes.js';
import type { MaintenanceReport } from './maintenanceTypes.js';

// The Driving Score shapes live beside their generator, as maintenance's do;
// re-exported so the barrel still carries every report type.
export type {
  DrivingScoreReport,
  DrivingScoreReportRow,
  ViolationsReport,
} from './drivingTypes.js';

// ============================================
// Report Service Types
// ============================================

type ReportType = 'OBJECTS' | 'EVENTS' | 'DRIVING_SCORE' | 'VIOLATIONS' | 'MAINTENANCE';
type RowGroupBy = 'VEHICLE' | 'VEHICLE_GROUP' | 'DRIVER' | 'DATE';

export interface ReportConfig {
  reportType: ReportType;
  rowGroupBy: RowGroupBy;
  eventTypes: string[];
  columns: string[];
  from: Date;
  to: Date;
  vehicleIds?: string[];
  groupIds?: string[];
  driverIds?: string[];
  /**
   * Maintenance-report performer filter: `createdById` user ids. Kept apart
   * from `driverIds` on purpose — driving reports filter by `Driver` rows,
   * maintenance filters by the `User` who logged the work, and one shared
   * field with two meanings has already been wrong once.
   */
  performerIds?: string[];
  /** EVENTS reports only — see the schema for why. */
  geofenceIds?: string[];
  geofenceMode?: 'inside' | 'outside';
  organizationId?: string;
  /**
   * The zone a DATE row's day is counted in — the requester's (or, scheduled,
   * the report owner's) preference, as the Driving Score screen counts it.
   * UTC when absent.
   */
  timeZone?: string;
  /** The PDF's language (`en`, `ru`), from the same preference. English when absent. */
  language?: string;
  /**
   * VIOLATIONS only: the feed's own filters, so a file carries what the
   * violations tab shows — severities kept, and the least scored value.
   */
  severities?: string[];
  minValue?: number;
  /**
   * RBAC short-circuit. Set to `true` when a grant-restricted caller resolves
   * to ZERO accessible vehicles. In that case the report MUST be empty — the
   * generators skip all queries and return zeroed results, rather than running
   * an unfiltered (whole-org) query. This distinguishes the empty-restriction
   * case from `vehicleIds: undefined` (no restriction / unrestricted caller).
   */
  restrictedToEmptyScope?: boolean;
}

export interface ObjectsReportRow {
  groupKey: string;
  groupLabel: string;
  vehicleId?: string;
  vehicleName?: string;
  plateNumber?: string;
  groupId?: string;
  groupName?: string;
  driverId?: string;
  driverName?: string;
  date?: string;
  eventCount: number;
  tripCount: number;
  totalDistance: number;
  maxSpeed: number;
  speedingCount: number;
  harshAccelerationCount: number;
  harshBrakingCount: number;
  harshCorneringCount: number;
  idleCount: number;
  totalIdleDuration: number; // minutes
  fuelFillCount: number;
  fuelDrainCount: number;
  /**
   * Average eco-driving score (0–100) over TRIP_END events in the group, or
   * null when no scored trips exist. Sourced from Event.ecoScore (Postgres).
   */
  ecoScore: number | null;
  /**
   * The Driving Score report's score for this row (0–100; higher is better),
   * or null when it has none: no distance, or no scoring criteria configured.
   */
  drivingScore: number | null;
}

export interface EventsReportRow {
  id: string;
  vehicleId: string;
  vehicleName: string;
  plateNumber: string;
  driverName?: string;
  eventType: string;
  timestamp: Date;
  endTimestamp?: Date;
  duration?: number; // seconds
  lat?: number;
  lon?: number;
  data: Record<string, unknown>;
}

export interface ObjectsReport {
  type: 'OBJECTS';
  config: ReportConfig;
  rows: ObjectsReportRow[];
  totals: ObjectsReportRow;
  generatedAt: Date;
}

export interface EventsReport {
  type: 'EVENTS';
  config: ReportConfig;
  rows: EventsReportRow[];
  totalCount: number;
  generatedAt: Date;
  warning?: string;
  limited?: boolean;
  /**
   * Rows surviving the geofence filter. Present only when a geofence filter
   * applied: `totalCount` is always the database match count (exact unless
   * truncated), and this is what the filter kept from the fetched slice.
   */
  filteredCount?: number;
}

export type Report =
  | ObjectsReport
  | EventsReport
  | DrivingScoreReport
  | ViolationsReport
  | MaintenanceReport;

// Column definitions for export
export interface ColumnDefinition {
  key: string;
  label: string;
  width?: number;
  format?: 'text' | 'number' | 'date' | 'datetime' | 'duration';
}

export const OBJECTS_REPORT_COLUMNS: ColumnDefinition[] = [
  { key: 'groupLabel', label: 'Group', width: 25 },
  { key: 'vehicleName', label: 'Vehicle', width: 20 },
  { key: 'plateNumber', label: 'Plate Number', width: 15 },
  { key: 'driverName', label: 'Driver', width: 20 },
  { key: 'eventCount', label: 'Events', width: 10, format: 'number' },
  { key: 'tripCount', label: 'Trips', width: 10, format: 'number' },
  { key: 'totalDistance', label: 'Distance (km)', width: 15, format: 'number' },
  { key: 'maxSpeed', label: 'Max Speed (km/h)', width: 15, format: 'number' },
  { key: 'ecoScore', label: 'Eco Score', width: 12, format: 'number' },
  { key: 'drivingScore', label: 'Driving Score', width: 12, format: 'number' },
  { key: 'speedingCount', label: 'Speeding', width: 10, format: 'number' },
  { key: 'harshAccelerationCount', label: 'Harsh Accel', width: 12, format: 'number' },
  { key: 'harshBrakingCount', label: 'Harsh Brake', width: 12, format: 'number' },
  { key: 'harshCorneringCount', label: 'Harsh Corner', width: 12, format: 'number' },
  { key: 'idleCount', label: 'Idle Events', width: 12, format: 'number' },
  { key: 'totalIdleDuration', label: 'Idle (min)', width: 12, format: 'number' },
  { key: 'fuelFillCount', label: 'Fuel Fills', width: 12, format: 'number' },
  { key: 'fuelDrainCount', label: 'Fuel Drains', width: 12, format: 'number' },
];

export const EVENTS_REPORT_COLUMNS: ColumnDefinition[] = [
  { key: 'timestamp', label: 'Time', width: 20, format: 'datetime' },
  { key: 'vehicleName', label: 'Vehicle', width: 20 },
  { key: 'plateNumber', label: 'Plate Number', width: 15 },
  { key: 'driverName', label: 'Driver', width: 20 },
  { key: 'eventType', label: 'Event Type', width: 20 },
  { key: 'duration', label: 'Duration (s)', width: 12, format: 'number' },
  { key: 'lat', label: 'Latitude', width: 12, format: 'number' },
  { key: 'lon', label: 'Longitude', width: 12, format: 'number' },
];
