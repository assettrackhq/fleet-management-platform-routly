import { TripType } from '@prisma/client';
import { z } from 'zod';
import { TRIP_LIST_SORTS } from '../listSort.js';
import { cuidList, keyList, tripTypeList } from '../queryLists.js';

/** The selection cap the logbook's bulk bar mirrors. */
const MAX_SELECTION = 1000;

// Export query schema
export const exportQuerySchema = z.object({
  from: z.coerce
    .date()
    .describe('Start of the range, inclusive: ISO 8601 UTC. Matches trip start time.'),
  to: z.coerce
    .date()
    .describe('End of the range, inclusive: ISO 8601 UTC. Matches trip start time.'),
  vehicleId: z
    .string()
    .uuid()
    .optional()
    .describe('Only this vehicle (ID). Default all accessible.'),
  vehicleIds: cuidList
    .optional()
    .describe('Only these vehicles: comma-separated vehicle IDs. Wins over `vehicleId`.'),
  tripType: z
    .nativeEnum(TripType)
    .optional()
    .describe('Only this type: UNCLASSIFIED, BUSINESS, PERSONAL or COMMUTE. Default all.'),
  tripTypes: tripTypeList
    .optional()
    .describe('Only these types: comma-separated TripType values. Wins over `tripType`.'),
  driverId: z
    .string()
    .uuid()
    .optional()
    .describe('Only trips attributed to this driver (ID). Default all.'),
  groupId: z
    .string()
    .uuid()
    .optional()
    .describe('Only trips of vehicles in this group or any group below it (UUID).'),
  minDistance: z.coerce
    .number()
    .min(0)
    .optional()
    .describe('Only trips of at least this distance in km. Default all.'),
  /**
   * A bulk selection being exported, rather than a filter. Refused past the
   * cap rather than silently truncated: an export that quietly drops 500 of
   * 1500 selected trips reads as a complete file.
   */
  tripIds: cuidList
    .refine((ids) => ids.length <= MAX_SELECTION, {
      message: `At most ${MAX_SELECTION} trip IDs`,
    })
    .optional()
    .describe('Only these trips: comma-separated IDs, up to 1000. Wins over the filters.'),
  format: z
    .enum(['csv', 'pdf'])
    .default('csv')
    .describe('Output format: `csv` (default) or `pdf`.'),
  columns: keyList
    .optional()
    .describe(
      'Columns in order, comma-separated keys as the logbook table names them (e.g. `startTime,vehicle,distance`). Unknown keys are dropped; none known means the default set.'
    ),
  sort: z
    .enum(TRIP_LIST_SORTS)
    .default('startTime')
    .describe('Row order, the same keys the trip list sorts by. Default `startTime`.'),
  dir: z.enum(['asc', 'desc']).default('asc').describe('Sort direction. Default ascending.'),
});

// Bulk classify schema
export const bulkClassifySchema = z.object({
  tripIds: z
    .array(z.string().uuid())
    .min(1)
    .max(100)
    .describe('IDs of the trips to reclassify, 1-100. All must be accessible to the caller.'),
  tripType: z
    .nativeEnum(TripType)
    .describe('Type to set on every listed trip: UNCLASSIFIED, BUSINESS, PERSONAL or COMMUTE.'),
});

// Summary query schema
export const summaryQuerySchema = z.object({
  from: z.coerce
    .date()
    .describe('Start of the range, inclusive: ISO 8601 UTC. Matches trip start time.'),
  to: z.coerce
    .date()
    .describe('End of the range, inclusive: ISO 8601 UTC. Matches trip start time.'),
  vehicleId: z
    .string()
    .uuid()
    .optional()
    .describe('Only this vehicle (ID). Default all accessible.'),
  vehicleIds: cuidList
    .optional()
    .describe('Only these vehicles: comma-separated vehicle IDs. Wins over `vehicleId`.'),
  tripTypes: tripTypeList.optional().describe('Only these types: comma-separated TripType values.'),
  driverId: z
    .string()
    .uuid()
    .optional()
    .describe('Only trips attributed to this driver (ID). Default all.'),
  groupId: z
    .string()
    .uuid()
    .optional()
    .describe('Only trips of vehicles in this group or any group below it (UUID).'),
  minDistance: z.coerce
    .number()
    .min(0)
    .optional()
    .describe('Only trips of at least this distance in km. Default all.'),
  groupBy: z
    .enum(['day', 'week', 'month'])
    .default('day')
    .describe('Bucket size of the returned time series. Default day.'),
});

// Types for summary data
export type TripSummaryTotalsRow = {
  total_trips: bigint;
  total_distance: number | null;
  total_duration: number | null;
  business: bigint;
  personal: bigint;
  commute: bigint;
  unclassified: bigint;
};

export type TripSummarySeriesRow = TripSummaryTotalsRow & {
  period: Date | string;
};
