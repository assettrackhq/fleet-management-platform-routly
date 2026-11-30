import { ExpenseType, TripType } from '@prisma/client';
import { patchOf } from '@routly/shared';
import { z } from 'zod';
import { createPaginationSchema, queryBoolean } from '../../schemas/common.js';
import { sensorStatsParam } from '../../services/sensors/statistics/index.js';
import { TRIP_LIST_SORTS } from './listSort.js';
import { cuidList, tripTypeList } from './queryLists.js';

// ID parameter schema - trip IDs use custom format: trip_{vehicleId}_{timestamp}
export const tripIdParam = z.object({
  id: z.string().min(1).describe('Trip ID (UUID), as returned by the trip list.'),
});

/** Query of `GET /v1/trips/:id`: the same statistics the list answers (#269). */
export const tripDetailQuerySchema = z.object({ sensorStats: sensorStatsParam });

/** Path parameters of the per-expense routes (kept next to `tripIdParam`). */
export const expenseIdParam = z.object({
  id: tripIdParam.shape.id,
  expenseId: z.string().uuid().describe('Expense ID (UUID) from the trip detail `expenses` list.'),
});

/** Body of `POST /v1/trips/:id/expenses`. Exported so tests check this one, not a copy. */
export const createExpenseSchema = z.object({
  type: z.nativeEnum(ExpenseType).describe('Expense category: TOLL, PARKING, FUEL, MEAL or OTHER.'),
  amount: z.number().positive().describe('Amount in the given currency. Must be greater than 0.'),
  currency: z
    .string()
    .length(3)
    .default('USD')
    .describe('ISO 4217 currency code, 3 letters (for example EUR). Default USD.'),
  description: z.string().max(500).optional().describe('Free-text note, up to 500 characters.'),
  receiptUrl: z.string().url().optional().describe('Link to a receipt image or document.'),
});

/** Body of `PATCH /v1/trips/:id/expenses/:expenseId`: every create field, all optional. */
export const updateExpenseSchema = patchOf(createExpenseSchema).extend({
  // `patchOf` rebuilds the optional fields without their descriptions.
  currency: z
    .string()
    .length(3)
    .optional()
    .describe('ISO 4217 currency code, 3 letters (for example EUR).'),
  description: createExpenseSchema.shape.description,
  receiptUrl: createExpenseSchema.shape.receiptUrl,
});

// Query schema for listing trips
const tripPagination = createPaginationSchema({ limit: 25 });
export const tripsQuerySchema = tripPagination.omit({ page: true }).extend({
  limit: tripPagination.shape.limit.describe('Trips per page, 1-100. Default 25.'),
  cursor: z
    .string()
    .optional()
    .describe(
      'Opaque nextCursor from the preceding page, for the same filters and `sort`/`dir`. Omit for the first page.'
    ),
  vehicleId: z.string().uuid().optional().describe('Only trips of this vehicle (ID).'),
  vehicleIds: cuidList
    .optional()
    .describe('Only trips of these vehicles: comma-separated vehicle IDs. Wins over `vehicleId`.'),
  groupId: z
    .string()
    .uuid()
    .optional()
    .describe('Only trips of vehicles in this group or any group below it (UUID).'),
  driverId: z.string().uuid().optional().describe('Only trips attributed to this driver (ID).'),
  tripType: z
    .nativeEnum(TripType)
    .optional()
    .describe('Only trips of this type: UNCLASSIFIED, BUSINESS, PERSONAL or COMMUTE.'),
  tripTypes: tripTypeList
    .optional()
    .describe('Only trips of these types: comma-separated TripType values. Wins over `tripType`.'),
  from: z.coerce
    .date()
    .optional()
    .describe('Only trips that started at or after this instant (ISO 8601, UTC).'),
  to: z.coerce
    .date()
    .optional()
    .describe('Only trips that started at or before this instant (ISO 8601, UTC).'),
  minDistance: z.coerce
    .number()
    .min(0)
    .optional()
    .describe('Only trips of at least this distance in km. Default all.'),
  // A paged list sorted anywhere but the database is a reshuffled page, not
  // an ordering — and the table sorts every column but the computed score.
  sort: z
    .enum(TRIP_LIST_SORTS)
    .default('startTime')
    .describe('Row order. Default newest first (`startTime` descending).'),
  dir: z.enum(['asc', 'desc']).default('desc').describe('Sort direction. Default descending.'),
  /**
   * Score every listed trip. Off by default: a page of scores costs a
   * profile resolution plus one Activity query, and most list consumers —
   * the map, the expenses — never look at the column.
   */
  withDrivingScore: queryBoolean(
    'Set `true` to add a `drivingScore` object to every listed trip (slower). Default false.'
  ),
  /** Over each listed trip's start to end (#265); one telemetry query per batch. */
  sensorStats: sensorStatsParam,
});

/** The list's filters and order without its paging: what previous/next walks. */
export const tripNeighboursQuerySchema = tripsQuerySchema.omit({
  cursor: true,
  limit: true,
  withDrivingScore: true,
  sensorStats: true,
});

// Schema for updating trip metadata
export const updateTripSchema = z.object({
  tripType: z
    .nativeEnum(TripType)
    .optional()
    .describe('Classification: UNCLASSIFIED, BUSINESS, PERSONAL or COMMUTE.'),
  tripCategory: z
    .string()
    .max(100)
    .optional()
    .nullable()
    .describe('Free-text category, up to 100 characters. null clears it.'),
  tags: z.array(z.string()).optional().describe('Replaces the trip tags with this list.'),
  // References into the operator's own customer and project records, which live
  // in whatever system they already use. There is no Customer or Project table
  // here, so these were validated as `.uuid()` — a shape only this database
  // generates — and an operator whose invoicing system numbers customers
  // `ACME-0042` could not save one. Opaque and bounded is the honest rule.
  customerId: z
    .string()
    .min(1)
    .max(64)
    .optional()
    .nullable()
    .describe("Opaque reference to the customer in the operator's own system. null clears it."),
  projectId: z
    .string()
    .min(1)
    .max(64)
    .optional()
    .nullable()
    .describe("Opaque reference to the project in the operator's own system. null clears it."),
  mileageRate: z
    .number()
    .min(0)
    .optional()
    .nullable()
    .describe('Reimbursement per km in the expense currency, 0 or more. null clears it.'),
});

// Schema for batch geocoding - tripIds use custom format: trip_{vehicleId}_{timestamp}
export const geocodeBatchSchema = z.object({
  tripIds: z
    .array(z.string().min(1))
    .max(50)
    .optional()
    .describe('Trip IDs to geocode (up to 50). Omit to take trips that lack an address.'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(50)
    .describe('Most trips to process in this call, 1-100. Default 50.'),
});

// Schema for driver override
export const overrideTripDriverSchema = z.object({
  driverId: z
    .string()
    .uuid()
    .nullable()
    .describe('Driver ID (UUID) to assign to the trip, or null to remove the assignment.'),
});
