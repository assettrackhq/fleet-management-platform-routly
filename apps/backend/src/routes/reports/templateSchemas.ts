import { patchOf } from '@routly/shared';
import { z } from 'zod';
import { reportTemplateConfigSchema, reportTypeSchema } from '../../services/reports/apiSchemas.js';
import { parseSchedule } from '../../services/reports/schedule.js';

export const createTemplateSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).nullish(),
  reportType: reportTypeSchema,
  rowGroupBy: z.enum(['VEHICLE', 'VEHICLE_GROUP', 'DRIVER', 'DATE']),
  eventTypes: z.array(z.string()).default([]),
  columns: z.array(z.string()).default([]),
  defaultPeriod: z.string().max(50).nullish(),
  config: z.record(z.string(), z.unknown()).pipe(reportTemplateConfigSchema),
  schedule: z
    .string()
    .max(32)
    .refine((value) => parseSchedule(value) !== null, {
      message: 'Schedule must be daily:HH:MM, weekly:1-7:HH:MM or monthly:1-31:HH:MM',
    })
    .nullish()
    .describe(
      'Delivery time in the organisation IANA time zone. Monthly days beyond the end of the month use its last day.'
    ),
  recipients: z.array(z.string().email()).max(20).default([]),
});

export const updateTemplateSchema = patchOf(createTemplateSchema);
export const templateIdParam = z.object({ id: z.string().describe('Report template ID.') });
