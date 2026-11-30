import type { PrismaClient } from '@prisma/client';
import type { TrackOptions, TrackPoint } from 'fleet-telematics-store';
import { coerceRow } from './shared.js';

/**
 * Track points for the map/playback views.
 *
 * Mirrors the ClickHouse version including its thinning rule: for ranges longer
 * than a day, keep every Nth point (N scaled to the range) so a month-long
 * playback returns a bounded, evenly-spaced path instead of the first `limit`
 * points of day one.
 */
export async function getTrackByIdent(
  prisma: PrismaClient,
  ident: string,
  from: Date,
  to: Date,
  options: TrackOptions = {}
): Promise<TrackPoint[]> {
  const { limit = 5000, sampling = true } = options;
  const effectiveLimit = Math.min(limit, 50000);
  const rangeHours = Math.max(0, (to.getTime() - from.getTime()) / (1000 * 60 * 60));

  const rows =
    sampling && rangeHours > 24
      ? await sampledTrack(prisma, ident, from, to, effectiveLimit, sampleRateFor(rangeHours))
      : await fullTrack(prisma, ident, from, to, effectiveLimit);

  return rows.map(coerceRow);
}

function sampleRateFor(rangeHours: number): number {
  return Math.max(1, Math.ceil(rangeHours / 24));
}

async function fullTrack(
  prisma: PrismaClient,
  ident: string,
  from: Date,
  to: Date,
  limit: number
): Promise<TrackPoint[]> {
  return prisma.$queryRaw<TrackPoint[]>`
    SELECT
      to_char(timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS') AS timestamp,
      lat, lon, speed, course, ignition
    FROM telemetry
    WHERE ident = ${ident}
      AND timestamp >= ${from} AND timestamp <= ${to}
      AND (lat <> 0 OR lon <> 0)
    ORDER BY timestamp ASC
    LIMIT ${limit}
  `;
}

async function sampledTrack(
  prisma: PrismaClient,
  ident: string,
  from: Date,
  to: Date,
  limit: number,
  sampleRate: number
): Promise<TrackPoint[]> {
  return prisma.$queryRaw<TrackPoint[]>`
    SELECT timestamp, lat, lon, speed, course, ignition
    FROM (
      SELECT
        to_char(timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS') AS timestamp,
        lat, lon, speed, course, ignition,
        row_number() OVER (ORDER BY timestamp ASC) AS rn
      FROM telemetry
      WHERE ident = ${ident}
        AND timestamp >= ${from} AND timestamp <= ${to}
        AND (lat <> 0 OR lon <> 0)
    ) numbered
    WHERE rn % ${sampleRate} = 1
    ORDER BY timestamp ASC
    LIMIT ${limit}
  `;
}
