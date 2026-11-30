import { z } from 'zod';
import { queryBoolean } from '../../../schemas/common.js';
import { JOURNAL_SOURCES } from '../../../services/events/journal/filter.js';
import { sensorStatsParam } from '../../../services/sensors/statistics/index.js';
import { commaSeparatedList } from '../../trips/queryLists.js';

const cuidList = commaSeparatedList(z.string().uuid());
const typeList = commaSeparatedList(z.string().regex(/^[A-Za-z0-9_-]{1,64}$/));
const sourceList = commaSeparatedList(z.enum(JOURNAL_SOURCES));

export const journalQuerySchema = z.object({
  cursor: z
    .string()
    .optional()
    .describe('Opaque nextCursor from the preceding page. Omit for the first.'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(200)
    .default(50)
    .describe('Rows per page, 1-200. Default 50.'),
  vehicleId: z.string().uuid().optional().describe('Only rows of this vehicle (ID).'),
  vehicleIds: cuidList
    .optional()
    .describe('Only rows of these vehicles: comma-separated vehicle IDs. Intersects `vehicleId`.'),
  groupId: z
    .string()
    .uuid()
    .optional()
    .describe('Only rows of vehicles in this group or any group below it (ID).'),
  driverId: z
    .string()
    .uuid()
    .optional()
    .describe('Only rows attributed to this driver (ID). Events and alerts carry no driver.'),
  types: typeList
    .optional()
    .describe(
      'Only these types: comma-separated activity slugs (idle, parking, geofence-visit) and event or alert type codes. Default every type but trips.'
    ),
  sources: sourceList
    .optional()
    .describe('Only these sources: comma-separated activity, event, alert. Default all three.'),
  severity: z
    .enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
    .optional()
    .describe('Only rows of this severity. Events take the severity of their event type.'),
  active: queryBoolean(
    'true: only what is still going on (open activities, unresolved alerts); false: only what is over. Default both.'
  ),
  geofenceId: z
    .string()
    .uuid()
    .optional()
    .describe('Only rows that name this geofence (ID), such as visits.'),
  withTrips: queryBoolean('true includes trips and their start/end events. Default false.'),
  from: z.coerce
    .date()
    .optional()
    .describe('Rows that end at or after this instant (ISO 8601 UTC), open ones included.'),
  to: z.coerce
    .date()
    .optional()
    .describe('Rows that begin at or before this instant (ISO 8601 UTC).'),
  // Over each row's begin to end, up to now while an activity is open; a point
  // event or an alert has no window and reads null.
  sensorStats: sensorStatsParam,
});
