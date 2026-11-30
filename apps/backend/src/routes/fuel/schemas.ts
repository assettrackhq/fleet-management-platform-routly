import { z } from 'zod';
import {
  baseDateRangeSchema,
  COLLECTION_MAX_LIMIT,
  createPaginationSchema,
  paginationSchema,
  queryBoolean,
  withDateRangeValidation,
} from '../../schemas/common.js';
import { FUEL_EVENT_SORTS } from '../../services/fuel/eventSort.js';

const fuelGroupBySchema = z
  .enum(['vehicle', 'driver', 'group', 'date'])
  .optional()
  .default('vehicle')
  .describe('How rows are aggregated: vehicle (default), driver, group or date.');
/** The `Event.type` values that make an event a fuel event. */
const FUEL_EVENT_TYPES = ['FUEL_FILL', 'FUEL_DRAIN'] as const;

const fuelEventTypeSchema = z
  .enum(FUEL_EVENT_TYPES)
  .optional()
  .describe('Only events of this type: FUEL_FILL (refuel) or FUEL_DRAIN (fuel loss or theft).');
const fuelBucketSchema = z
  .enum(['day', 'week'])
  .optional()
  .default('day')
  .describe('Bucket size of each row: day (default) or week.');

const MAX_DAYS = 120;

// Fields repeated across the fuel queries, described once.
const range = {
  from: baseDateRangeSchema.shape.from.describe('Period start, ISO 8601 UTC datetime.'),
  to: baseDateRangeSchema.shape.to.describe(
    `Period end, ISO 8601 UTC datetime. The range is at most ${MAX_DAYS} days.`
  ),
};
const vehicleFilter = z.string().optional().describe('Only this vehicle ID.');
const groupFilter = z.string().optional().describe('Only vehicles in this group ID.');
const driverFilter = z.string().optional().describe('Only vehicles assigned to this driver ID.');
const formatField = z
  .enum(['csv', 'xlsx', 'pdf'])
  .optional()
  .default('csv')
  .describe('File format: csv (default), xlsx or pdf.');

// F013: the overview fanned out to three fleet-size backends per request.
// Page over the vehicle set (the cost driver) and cap the page at
// COLLECTION_MAX_LIMIT so one request can never pull the whole fleet.
const fuelOverviewPaginationSchema = createPaginationSchema({
  page: 1,
  limit: 100,
  maxLimit: COLLECTION_MAX_LIMIT,
});

const overviewPaging = {
  page: fuelOverviewPaginationSchema.shape.page.describe(
    '1-based page over the vehicle set. Defaults to 1.'
  ),
  limit: fuelOverviewPaginationSchema.shape.limit.describe(
    `Vehicles per page, 1-${COLLECTION_MAX_LIMIT}. Defaults to 100.`
  ),
};

const eventFilters = {
  type: fuelEventTypeSchema,
  vehicleId: vehicleFilter,
  groupId: groupFilter,
  driverId: driverFilter,
  minVolume: z.coerce
    .number()
    .min(0)
    .optional()
    .describe('Only events of at least this volume, in litres.'),
  suddenOnly: queryBoolean('When true, only sudden drains (likely theft or leak).'),
  sort: z
    .enum(FUEL_EVENT_SORTS)
    .default('timestamp')
    .describe('Row order. Default newest first (`timestamp` descending).'),
  dir: z.enum(['asc', 'desc']).default('desc').describe('Sort direction. Default descending.'),
};

export const fuelOverviewQuerySchema = withDateRangeValidation(
  baseDateRangeSchema.merge(fuelOverviewPaginationSchema).extend({
    ...range,
    ...overviewPaging,
    groupBy: fuelGroupBySchema,
    vehicleId: vehicleFilter,
    groupId: groupFilter,
    driverId: driverFilter,
  }),
  MAX_DAYS
);

export const fuelEventsQuerySchema = withDateRangeValidation(
  baseDateRangeSchema.merge(paginationSchema).extend({
    ...range,
    page: paginationSchema.shape.page.describe('1-based page number. Defaults to 1.'),
    limit: paginationSchema.shape.limit.describe('Page size, 1-100. Defaults to 20.'),
    ...eventFilters,
  }),
  MAX_DAYS
);

export const fuelTimeseriesQuerySchema = withDateRangeValidation(
  baseDateRangeSchema.extend({
    ...range,
    vehicleId: z.string().describe('Vehicle ID to return the series for.'),
    bucket: fuelBucketSchema,
  }),
  MAX_DAYS
);

export const fuelQualityQuerySchema = withDateRangeValidation(
  baseDateRangeSchema.extend({
    ...range,
    vehicleId: vehicleFilter.describe('Only this vehicle ID. Omit for all accessible vehicles.'),
  }),
  MAX_DAYS
);

export const fuelOverviewExportSchema = withDateRangeValidation(
  baseDateRangeSchema.extend({
    ...range,
    groupBy: fuelGroupBySchema,
    vehicleId: vehicleFilter,
    groupId: groupFilter,
    driverId: driverFilter,
    format: formatField,
  }),
  MAX_DAYS
);

export const fuelEventsExportSchema = withDateRangeValidation(
  baseDateRangeSchema.merge(paginationSchema).extend({
    ...range,
    page: paginationSchema.shape.page.describe(
      'Ignored: the export contains every matching event.'
    ),
    limit: paginationSchema.shape.limit.describe(
      'Ignored: the export contains every matching event.'
    ),
    ...eventFilters,
    format: formatField,
  }),
  MAX_DAYS
);
