import { patchOf } from '@routly/shared';
import { z } from 'zod';
import { idParam, queryBoolean } from '../../schemas/common.js';

/**
 * What a garage types, validated before it becomes metres and seconds.
 *
 * The ceilings are not arbitrary: a million kilometres is past any interval a
 * fleet runs, and they stop a typo in a units field from becoming a plan that
 * never comes due. The journal side — records, their filters and the export —
 * is in `schemas.records.ts`.
 */

const km = z.number().min(1).max(1_000_000);
const hours = z.number().min(1).max(100_000);
const days = z.number().int().min(1).max(3650);

export const planIdParam = idParam('Maintenance plan ID.');
export const recordIdParam = idParam('Maintenance record ID.');

export const attachmentIdParam = z.object({
  id: z.string().uuid().describe('Maintenance record ID.'),
  attachmentId: z.string().uuid().describe('Attachment ID, as listed in the record attachments.'),
});

/** Bulk writes stop here: past it a request is a migration, not a click. */
export const BULK_PLAN_MAX_VEHICLES = 500;

/** The plan without its vehicle: one shape for a single and a bulk create. */
const planShape = z.object({
  name: z
    .string()
    .min(1)
    .max(120)
    .describe('Plan name, for example "Oil change", 1-120 characters.'),
  notes: z.string().max(2000).nullish().describe('Free-text notes, up to 2000 characters.'),
  intervalKm: km
    .nullish()
    .describe(
      'Repeat every this many kilometres of odometer, 1-1000000. Null for no distance trigger.'
    ),
  intervalHours: hours
    .nullish()
    .describe('Repeat every this many engine hours, 1-100000. Null for no engine-hours trigger.'),
  intervalDays: days
    .nullish()
    .describe('Repeat every this many calendar days, 1-3650. Null for no time trigger.'),
  leadKm: km
    .nullish()
    .describe(
      'Status becomes DUE_SOON this many kilometres before due. Null uses 10% of the interval.'
    ),
  leadHours: hours
    .nullish()
    .describe(
      'Status becomes DUE_SOON this many engine hours before due. Null uses 10% of the interval.'
    ),
  leadDays: days
    .nullish()
    .describe('Status becomes DUE_SOON this many days before due. Null uses 10% of the interval.'),
  /** Where to count the first interval from. Omitted means the plan is new. */
  lastServiceAt: z.coerce
    .date()
    .nullish()
    .describe(
      'When the service was last done, ISO 8601 UTC; the first interval counts from here. Omitted means the plan starts now. Cannot be changed once the plan has service records.'
    ),
  lastServiceKm: z
    .number()
    .min(0)
    .max(10_000_000)
    .nullish()
    .describe(
      "Odometer in kilometres at the last service; the first distance interval counts from here. Omitted uses the vehicle's current reading."
    ),
  lastServiceHours: z
    .number()
    .min(0)
    .max(1_000_000)
    .nullish()
    .describe(
      "Engine hours at the last service; the first engine-hours interval counts from here. Omitted uses the vehicle's current reading."
    ),
  isEnabled: z
    .boolean()
    .optional()
    .describe('Whether the plan is tracked. Disabled plans are hidden from the default list.'),
});

export const planBody = z
  .object({ vehicleId: z.string().uuid().describe('Vehicle the plan belongs to.') })
  .extend(planShape.shape);

/** One plan shape for many vehicles; the vehicle comes from the selection. */
export const bulkPlanBody = z
  .object({
    /** Up to 500 together with the group's vehicles; duplicates count once. */
    vehicleIds: z
      .array(z.string().uuid())
      .max(BULK_PLAN_MAX_VEHICLES)
      .optional()
      .describe(
        `Vehicles to create the plan for; at most ${BULK_PLAN_MAX_VEHICLES} together with the group's vehicles, duplicates counted once.`
      ),
    groupId: z
      .string()
      .uuid()
      .optional()
      .describe("Also create the plan for every vehicle in this group (the organization's own)."),
  })
  .extend(planShape.shape);

export const planUpdateBody = patchOf(planBody).omit({ vehicleId: true });

const planStatus = z.enum(['OK', 'DUE_SOON', 'OVERDUE']);

export const planQuery = z.object({
  vehicleId: z.string().uuid().optional().describe('Only plans of this vehicle.'),
  status: z
    .union([planStatus, z.array(planStatus)])
    .optional()
    .describe(
      'Only plans in this status (repeat the parameter for several): OK, DUE_SOON or OVERDUE.'
    ),
  includeDisabled: queryBoolean('Include disabled plans. Defaults to false.'),
});

export const summaryQuery = z.object({
  attentionLimit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(8)
    .describe('How many of the worst standings the attention list carries, 1-50. Defaults to 8.'),
  recentLimit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10)
    .describe('How many of the latest journal rows come along, 1-50. Defaults to 10.'),
});

export const templateIdParam = z.object({
  id: z.string().uuid().describe('Maintenance plan template ID.'),
});

const templateFields = {
  name: z.string().min(1).max(120),
  notes: z.string().max(2000).nullish(),
  groupId: z.string().uuid().nullish(),
  intervalKm: km.nullish(),
  intervalHours: hours.nullish(),
  intervalDays: days.nullish(),
  leadKm: km.nullish(),
  leadHours: hours.nullish(),
  leadDays: days.nullish(),
  isEnabled: z.boolean().optional(),
};

export const templateBody = z.object(templateFields);

export const templatePatchBody = z
  .object({
    ...templateFields,
    /** Push the shared fields to plans that still follow the template. */
    propagate: z.boolean().optional(),
  })
  .partial();

export const templateApplyBody = z.object({
  vehicleIds: z.array(z.string().uuid()).max(BULK_PLAN_MAX_VEHICLES).optional(),
  groupId: z.string().uuid().optional(),
});

export const costsQuery = z.object({
  vehicleId: z.string().uuid().optional().describe('Only this vehicle.'),
  from: z.string().datetime().describe('Period start, ISO 8601 date-time.'),
  to: z.string().datetime().describe('Period end, ISO 8601 date-time.'),
});
