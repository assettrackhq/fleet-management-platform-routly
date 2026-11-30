import { Prisma, type PrismaClient } from '@prisma/client';
import { type CapturedSensorValues, capturedSensorValuesOf } from '@routly/shared';
import type { JournalRawRow } from './sql.js';

/**
 * The sensor values each journal row's event captured (#267).
 *
 * An event row carries them in its own data. An alert reads them off the
 * event that raised it, and a configured state's activity off the event that
 * opened it — the first event of its type inside it, the same one the journal
 * hides behind the activity. Only the rows on the page are looked up, and
 * they are already scoped to the caller's organisation and vehicles.
 */

interface Found {
  id: string;
  sensorValues: unknown;
}

const asData = (row: Found) => ({ sensorValues: row.sensorValues });

/** `eventTypeOfSlug(a."kind")` in SQL: the type the interval's own events are written under. */
const SLUG_CODE = Prisma.sql`upper(replace(a."kind", '-', '_'))`;

export async function journalSensorValues(
  prisma: PrismaClient,
  rows: JournalRawRow[]
): Promise<Map<string, CapturedSensorValues>> {
  const out = new Map<string, CapturedSensorValues>();
  const set = (key: string, values: CapturedSensorValues | undefined) => {
    if (values) out.set(key, values);
  };

  for (const row of rows) {
    if (row.source === 'event') set(`event:${row.id}`, capturedSensorValuesOf(row.payload));
  }

  const activities = rows.filter((row) => row.source === 'activity').map((row) => row.id);
  const alerts = rows.filter((row) => row.source === 'alert' && row.eventId).map((row) => row.id);

  const [opened, raised] = await Promise.all([
    activities.length > 0
      ? prisma.$queryRaw<Found[]>(Prisma.sql`
          SELECT a.id, (
            SELECT e.data->'sensorValues' FROM "event" e
            WHERE e."vehicle_id" = a."vehicle_id" AND e.type = ${SLUG_CODE}
              AND e.timestamp >= a."began_at" AND (a."ended_at" IS NULL OR e.timestamp <= a."ended_at")
              AND e.data ? 'sensorValues'
            ORDER BY e.timestamp ASC LIMIT 1
          ) AS "sensorValues"
          FROM "activity" a WHERE a.id IN (${Prisma.join(activities.map((id) => Prisma.sql`${id}::uuid`))})`)
      : [],
    alerts.length > 0
      ? prisma.$queryRaw<Found[]>(Prisma.sql`
          SELECT al.id, e.data->'sensorValues' AS "sensorValues"
          FROM "alert" al JOIN "event" e ON e.id::text = al."event_id"
          WHERE al.id IN (${Prisma.join(alerts.map((id) => Prisma.sql`${id}::uuid`))}) AND e.data ? 'sensorValues'`)
      : [],
  ]);

  for (const row of opened) set(`activity:${row.id}`, capturedSensorValuesOf(asData(row)));
  for (const row of raised) set(`alert:${row.id}`, capturedSensorValuesOf(asData(row)));
  return out;
}
