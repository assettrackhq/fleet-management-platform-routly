import { z } from 'zod';
import { queryStateList } from '../../schemas/common.js';
import { dateSchema } from './schemas.js';

export const summaryQuerySchema = z.object({
  date: dateSchema.describe(
    'Single day (YYYY-MM-DD) the stats cover. Defaults to today. Ignored when from or to is set.'
  ),
  from: dateSchema.describe(
    'First day (YYYY-MM-DD, inclusive) of the stats window. Defaults to the day of to.'
  ),
  to: dateSchema.describe(
    'Last day (YYYY-MM-DD, inclusive) of the stats window. Defaults to the day of from.'
  ),
  groupId: z
    .string()
    .uuid()
    .optional()
    .describe('Only count vehicles in this group or any group below it (UUID).'),
  state: queryStateList(
    'Only count vehicles holding any of these active states, comma-separated (a repeated state= reads the same): system slugs (moving, idling, parked, offline, in-geofence) or configured event slugs: a stateful type while its interval is open, a POINT type with a hold time while its last event is inside the hold.'
  ),
});
