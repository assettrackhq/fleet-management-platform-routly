import type { SensorStatKey } from '@routly/shared';
import type { ParseKeys } from 'i18next';
import type { DateRange, EventType, MetricType, ReportType, RowGroupBy } from './types';

// Metric Column Definition
export interface MetricColumn {
  id: MetricType;
  /** A key, not a word: the constant list below cannot call the translator. */
  labelKey: ParseKeys;
  unit?: string;
}

/**
 * Everything the builder holds, as one value — the request builders take
 * this rather than reading hook state, so generate, export and save cannot
 * drift apart and the pure builders stay testable without React.
 */
export interface BuilderState {
  reportType: ReportType;
  dateRange: DateRange;
  rowGroupBy: RowGroupBy;
  selectedMetrics: MetricType[];
  /** Per-vehicle objects reports only: a sensor's figure over the period, as a column. */
  selectedSensorStats: SensorStatKey[];
  selectedEventTypes: EventType[];
  vehicleIds: string[];
  groupIds: string[];
  driverIds: string[];
  geofenceIds: string[];
  geofenceMode: 'inside' | 'outside';
  severities: string[];
  minValue?: number;
}

// Metric definitions for UI
export const METRIC_COLUMNS: MetricColumn[] = [
  { id: 'eventCount', labelKey: 'reports.metricColumns.eventCount', unit: '' },
  { id: 'tripCount', labelKey: 'reports.metricColumns.tripCount', unit: '' },
  { id: 'totalDistance', labelKey: 'reports.metricColumns.totalDistance', unit: 'km' },
  { id: 'maxSpeed', labelKey: 'reports.metricColumns.maxSpeed', unit: 'km/h' },
  { id: 'ecoScore', labelKey: 'reports.metricColumns.ecoScore', unit: '' },
  { id: 'drivingScore', labelKey: 'reports.metricColumns.drivingScore', unit: '' },
  { id: 'speedingCount', labelKey: 'reports.metricColumns.speedingCount', unit: '' },
  {
    id: 'harshAccelerationCount',
    labelKey: 'reports.metricColumns.harshAccelerationCount',
    unit: '',
  },
  { id: 'harshBrakingCount', labelKey: 'reports.metricColumns.harshBrakingCount', unit: '' },
  { id: 'harshCorneringCount', labelKey: 'reports.metricColumns.harshCorneringCount', unit: '' },
  { id: 'idleCount', labelKey: 'reports.metricColumns.idleCount', unit: '' },
  { id: 'totalIdleDuration', labelKey: 'reports.metricColumns.totalIdleDuration', unit: 'min' },
  { id: 'fuelFillCount', labelKey: 'reports.metricColumns.fuelFillCount', unit: '' },
  { id: 'fuelDrainCount', labelKey: 'reports.metricColumns.fuelDrainCount', unit: '' },
];

/**
 * What the event picker offers when the API has not answered.
 *
 * Ids and keys rather than finished strings: this is a module constant, read
 * once when the module loads, and the language is chosen after that. The
 * component turns each id into a name through `useEventTypeLabel()`.
 */
export const FALLBACK_EVENT_TYPES: { id: EventType; descriptionKey: ParseKeys }[] = [
  { id: 'TRIP_END', descriptionKey: 'reports.eventDescriptions.TRIP_END' },
  { id: 'SPEEDING_END', descriptionKey: 'reports.eventDescriptions.SPEEDING_END' },
  { id: 'IDLE_END', descriptionKey: 'reports.eventDescriptions.IDLE_END' },
  { id: 'FUEL_DRAIN', descriptionKey: 'reports.eventDescriptions.FUEL_DRAIN' },
];

// Row group by options for UI
export const ROW_GROUP_OPTIONS: { id: RowGroupBy; labelKey: ParseKeys }[] = [
  { id: 'vehicle', labelKey: 'common.vehicle' },
  { id: 'group', labelKey: 'common.group' },
  { id: 'driver', labelKey: 'common.driver' },
  { id: 'date', labelKey: 'common.date' },
];

const ALL_GROUPINGS: readonly RowGroupBy[] = ROW_GROUP_OPTIONS.map((option) => option.id);

/**
 * The groupings each report type offers, first one the default. Maintenance
 * groups by vehicle, performer or day — never by group. EVENTS is a flat feed
 * the request always sends as DATE, so it keeps whatever the builder held.
 */
export const ROW_GROUP_BY_FOR: Record<ReportType, readonly RowGroupBy[]> = {
  OBJECTS: ALL_GROUPINGS,
  EVENTS: ALL_GROUPINGS,
  DRIVING_SCORE: ALL_GROUPINGS,
  VIOLATIONS: ALL_GROUPINGS,
  MAINTENANCE: ['vehicle', 'driver', 'date'],
};

/**
 * A grouping the type offers: the value itself, or the type's first option.
 * A type switch or a replayed config can carry one it does not — OBJECTS by
 * group into MAINTENANCE — and the backend would quietly answer per vehicle
 * under a "Group" header.
 */
export function fitRowGroupBy(reportType: ReportType, value: RowGroupBy | undefined): RowGroupBy {
  const allowed = ROW_GROUP_BY_FOR[reportType];
  return value && allowed.includes(value) ? value : allowed[0];
}
