import { capturedSensorValuesSchema } from '@routly/shared';
import { z } from 'zod';
import { cursorResponse, isoDateTime, responseSchemas } from '../../../lib/openapi/response.js';
import { JOURNAL_SOURCES } from '../../../services/events/journal/filter.js';
import { sensorStatsResponseSchema } from '../../../services/sensors/statistics/index.js';

const named = z.looseObject({ id: z.string(), name: z.string() });

const journalRowSchema = z.looseObject({
  id: z.string().describe('The activity, event or alert ID, per `source`.'),
  source: z.enum(JOURNAL_SOURCES).describe('Which record this row is: activity, event or alert.'),
  type: z
    .string()
    .describe('Activity slug (idle, parking, geofence-visit) or event or alert type code.'),
  vehicleId: z.string(),
  Vehicle: z.looseObject({ id: z.string(), name: z.string(), plateNumber: z.string().nullable() }),
  driverId: z.string().nullable(),
  Driver: named.nullable(),
  severity: z.string().nullable().describe('LOW, MEDIUM, HIGH or CRITICAL; null when unknown.'),
  begin: isoDateTime(),
  end: isoDateTime().nullable().describe('Null while open, and for a point event.'),
  active: z.boolean().describe('Still going on: an open activity or an unresolved alert.'),
  durationS: z
    .number()
    .int()
    .nullable()
    .describe('Seconds, up to now while open; null for a point event.'),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  geofenceId: z.string().nullable(),
  Geofence: named.nullable(),
  metrics: z
    .record(z.string(), z.unknown())
    .describe('Activity counters, or the event or alert data (without `sensorValues`).'),
  title: z.string().nullable().describe("An alert's title; null for the rest."),
  status: z.string().nullable().describe("An alert's status: NEW, ACKNOWLEDGED or RESOLVED."),
  eventId: z.string().nullable().describe('The event an alert was raised by; null for the rest.'),
  activityId: z
    .string()
    .nullable()
    .describe(
      'The interval an alert was raised by, a trip for a trip alert: the id of its own row in the journal; null for the rest.'
    ),
  notesCount: z.number().int().describe('Notes on the record; activities and events carry them.'),
  sensorStats: sensorStatsResponseSchema.describe(
    'Present when `sensorStats` was asked for: each requested statistic over the row, value and unit.'
  ),
  sensorValues: capturedSensorValuesSchema.describe(
    "Sensor values captured at the moment of the event, by sensor type, when its event type's output asks for them: an event's own, an alert's from the event that raised it, a configured state's from the event that opened it. Empty otherwise; a value is null when the unit had no such sensor or no reading in the 15 minutes before."
  ),
});

export const journalListResponses = responseSchemas({ 200: cursorResponse(journalRowSchema) });
