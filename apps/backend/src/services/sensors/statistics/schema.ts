import { sensorStatsQuery } from '@routly/shared';
import { z } from 'zod';

/** The `sensorStats` query parameter the record lists accept. */
export const sensorStatsParam = sensorStatsQuery
  .optional()
  .describe(
    'Sensor statistics to add to every record over its time window: comma-separated `<sensor type>.<statistic>` pairs, e.g. `fuel_consumed.delta,temperature.max,door.timeOn` (up to 12). Counters (mileage, engine_hours, fuel_consumed) answer initial, final and delta; other numeric sensors initial, final, min, max and avg; on/off sensors timeOn, in seconds. Each record then carries `sensorStats` with exactly these keys. Default none.'
  );

/**
 * What a record carries for each statistic it was asked for. `value` is null
 * when its unit has no such sensor, when no reading fell inside the window,
 * or when the record is a moment rather than a period.
 */
export const sensorStatsResponseSchema = z
  .record(
    z.string(),
    z.object({
      value: z.number().nullable(),
      unit: z.string().nullable(),
    })
  )
  .optional();
