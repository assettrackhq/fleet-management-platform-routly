import type { RowGroupBy } from '@/types';

/**
 * The report catalogue, the same fifteen the web app offers.
 *
 * The phone had no catalogue at all: Reports listed what somebody had already
 * built on a desktop and nothing else, so a fleet that had never opened the
 * web builder had an empty screen. These are definitions, not records — the
 * generator takes a type, a grouping and a list of columns, and every one of
 * these is four lines of that.
 *
 * Kept in step with `apps/frontend/src/app/dashboard/reports/presets.ts` by hand,
 * which is honest about what it is: two clients, one vocabulary, and no
 * machinery worth building to share fifteen constants. `RowGroupBy` does come
 * from `@routly/shared`, so the one field the API validates strictly cannot
 * drift; the columns are named below rather than taken from the server, which
 * sends them as plain strings.
 *
 * A preset is listed only if every metric and event type it names exists —
 * the three reports seeded into the database years ago ask for `distance`,
 * `trips` and `idleTime`, none of which are in the metric vocabulary, so they
 * render empty and no release can fix them.
 */

export type PresetCategory = 'activity' | 'safety' | 'fuel' | 'fleet';

/** The columns an OBJECTS report can add up, as the generator names them. */
type MetricType =
  | 'eventCount'
  | 'tripCount'
  | 'totalDistance'
  | 'maxSpeed'
  | 'ecoScore'
  | 'drivingScore'
  | 'speedingCount'
  | 'harshAccelerationCount'
  | 'harshBrakingCount'
  | 'harshCorneringCount'
  | 'idleCount'
  | 'totalIdleDuration'
  | 'fuelFillCount'
  | 'fuelDrainCount';

export interface ReportPreset {
  id: string;
  /** Keys, not words: a module constant cannot call the translator. */
  nameKey: string;
  descriptionKey: string;
  category: PresetCategory;
  reportType: 'OBJECTS' | 'EVENTS';
  rowGroupBy: RowGroupBy;
  /** OBJECTS only — the metric columns the server adds up. */
  columns?: MetricType[];
  /** EVENTS only. Empty means every type, which is the catch-all's point. */
  eventTypes?: string[];
}

export const PRESET_CATEGORIES: ReadonlyArray<{ id: PresetCategory; labelKey: string }> = [
  { id: 'activity', labelKey: 'reports.categories.activity' },
  { id: 'safety', labelKey: 'reports.categories.safety' },
  { id: 'fuel', labelKey: 'reports.categories.fuel' },
  { id: 'fleet', labelKey: 'reports.categories.fleet' },
];

const preset = (
  id: string,
  category: PresetCategory,
  rest: Omit<ReportPreset, 'id' | 'category' | 'nameKey' | 'descriptionKey'>
): ReportPreset => ({
  id,
  category,
  // The key is the id in camel case, which is how the web app names them too.
  nameKey: `reports.presets.${toCamel(id)}.name`,
  descriptionKey: `reports.presets.${toCamel(id)}.description`,
  ...rest,
});

function toCamel(id: string): string {
  return id.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

export const REPORT_PRESETS: readonly ReportPreset[] = [
  preset('driving-activity', 'activity', {
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE',
    columns: ['tripCount', 'totalDistance', 'ecoScore', 'maxSpeed', 'totalIdleDuration'],
  }),
  preset('trip-history', 'activity', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: ['TRIP_END'],
  }),
  preset('daily-breakdown', 'activity', {
    reportType: 'OBJECTS',
    rowGroupBy: 'DATE',
    columns: ['tripCount', 'totalDistance', 'totalIdleDuration', 'speedingCount'],
  }),
  preset('stop-history', 'activity', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: ['STOP', 'PARKING'],
  }),

  preset('safety-summary', 'safety', {
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE',
    columns: [
      'speedingCount',
      'harshBrakingCount',
      'harshAccelerationCount',
      'harshCorneringCount',
    ],
  }),
  preset('driver-scorecard', 'safety', {
    reportType: 'OBJECTS',
    rowGroupBy: 'DRIVER',
    columns: [
      'drivingScore',
      'speedingCount',
      'harshBrakingCount',
      'harshAccelerationCount',
      'harshCorneringCount',
      'totalDistance',
    ],
  }),
  preset('speeding-events', 'safety', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: ['SPEEDING_END'],
  }),
  preset('harsh-driving', 'safety', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: ['HARSH_BRAKING', 'HARSH_ACCELERATION', 'HARSH_CORNERING'],
  }),

  preset('engine-idling', 'fuel', {
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE',
    columns: ['idleCount', 'totalIdleDuration', 'totalDistance'],
  }),
  preset('fuel-events', 'fuel', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: ['FUEL_FILL', 'FUEL_DRAIN'],
  }),
  preset('fuel-losses', 'fuel', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: ['FUEL_DRAIN'],
  }),

  preset('group-summary', 'fleet', {
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE_GROUP',
    columns: ['tripCount', 'totalDistance', 'speedingCount', 'totalIdleDuration'],
  }),
  preset('geofence-visits', 'fleet', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: ['GEOFENCE_ENTER', 'GEOFENCE_EXIT'],
  }),
  preset('events-summary', 'fleet', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: [],
  }),
  preset('driver-assignment', 'fleet', {
    reportType: 'EVENTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: ['DRIVER_CHANGED'],
  }),
];

export function presetById(id: string): ReportPreset | undefined {
  return REPORT_PRESETS.find((entry) => entry.id === id);
}
