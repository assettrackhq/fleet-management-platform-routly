import { Prisma, type PrismaClient } from '@prisma/client';
import type { DeviceActivity, DeviceActivityFilter } from 'fleet-telematics-store';

/** Read from `telemetry_hourly`, so the look-back opens at the start of an hour. */
export async function getDeviceActivity(
  prisma: PrismaClient,
  days: number,
  { idents, excluding }: DeviceActivityFilter = {}
): Promise<DeviceActivity[]> {
  return prisma.$queryRaw<DeviceActivity[]>`
    SELECT ident, sum(points)::float8 AS messages,
      to_char(max(last_timestamp) AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS') AS "lastSeen",
      max(max_speed)::float8 AS "maxSpeed"
    FROM telemetry_hourly
    WHERE hour >= date_trunc('hour', now() - (${days} * INTERVAL '1 day')) AND ident != ''
      ${idents ? Prisma.sql`AND ident = ANY(${idents})` : Prisma.empty}
      ${excluding?.length ? Prisma.sql`AND NOT (ident = ANY(${excluding}))` : Prisma.empty}
    GROUP BY ident
    ORDER BY messages DESC
  `;
}
