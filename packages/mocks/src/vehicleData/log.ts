import {
  MAX_MESSAGE_LOG_DAYS,
  type MessageFilter,
  matchesMessageFilter,
  parseMessageFilters,
  seriesBucketSeconds,
} from '@routly/shared';
import type { VehicleResponse } from '../contractSupport';
import { type Sample, STEP_MS, sampleAt, snapBack } from './model';

/**
 * The message log and the sensor series, under the rules the API applies: a
 * week a page and a month a chart, newest-first paging by cursor, and a bucket
 * that keeps a chart to about five hundred points.
 */

const DAY_MS = 86_400_000;
const MAX_SERIES_DAYS = 31;

const refuse = (error: string) => ({ ok: false as const, status: 400 as const, error });

function window(fromText: string | null, toText: string | null, maxDays: number) {
  const from = new Date(fromText ?? '');
  const to = new Date(toText ?? '');
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return refuse('"from" and "to" must be ISO 8601 date-times');
  }
  if (from >= to) return refuse('"from" must be before "to"');
  const days = (to.getTime() - from.getTime()) / DAY_MS;
  if (days > maxDays) {
    return refuse(
      `Time range exceeds maximum of ${maxDays} days (requested: ${Math.ceil(days)} days)`
    );
  }
  return { ok: true as const, from: from.getTime(), to: to.getTime() };
}

export interface MessagesQuery {
  from: string | null;
  to: string | null;
  cursor?: string | null;
  limit?: string | null;
  params?: string[];
  where?: string | null;
}

export function vehicleMessages(vehicle: VehicleResponse, query: MessagesQuery) {
  const range = window(query.from, query.to, MAX_MESSAGE_LOG_DAYS);
  if (!range.ok) return range;

  const limit = Number(query.limit ?? 200);
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) return refuse('limit must be 1-1000');
  // The cursor is the last row's epoch milliseconds: opaque to a client all
  // the same, and readable in a test.
  const before = query.cursor ? Number(query.cursor) : null;
  if (before !== null && !Number.isFinite(before)) return refuse('Invalid cursor');

  const filters = query.where
    ? parseMessageFilters(query.where)
    : { ok: true as const, filters: [] };
  if (!filters.ok) return refuse(filters.error);

  const params = query.params ?? [];
  const powered = vehicle.assetClass !== 'UNPOWERED';
  const matches = (sample: Sample) =>
    filters.filters.every((filter) => {
      const reading = readingOf(sample, filter, powered);
      return reading !== null && matchesMessageFilter(reading, filter);
    });
  const rows: Sample[] = [];
  let t = snapBack(vehicle, before === null ? range.to : Math.min(range.to, before - 1));
  while (t !== null && t >= range.from && rows.length <= limit) {
    const sample = sampleAt(vehicle, t);
    if (sample && matches(sample)) rows.push(sample);
    t -= STEP_MS;
  }

  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    ok: true as const,
    body: {
      vehicleId: vehicle.id,
      from: new Date(range.from).toISOString(),
      to: new Date(range.to).toISOString(),
      params,
      rows: page.map((row) => ({
        timestamp: row.timestamp,
        lat: row.lat,
        lon: row.lon,
        speed: row.speed,
        course: row.course,
        ignition: powered ? row.ignition : null,
        satellites: row.satellites,
        params: Object.fromEntries(params.map((key) => [key, row.params[key] ?? null])),
      })),
      page: {
        limit,
        nextCursor: rows.length > limit && last ? String(new Date(last.timestamp).getTime()) : null,
      },
    },
  };
}

/** The fixed channels, with the unit the API reports for each. */
const CHANNELS: Record<string, { unit: string | null; read: (s: Sample) => number | null }> = {
  speed: { unit: 'km/h', read: (s) => s.speed },
  ignition: { unit: null, read: (s) => (s.ignition ? 1 : 0) },
  fuelLevel: { unit: 'L', read: (s) => s.fuelLevel },
  mileage: { unit: 'km', read: (s) => s.mileage },
  externalVoltage: { unit: 'V', read: (s) => s.externalVoltage },
  batteryVoltage: { unit: 'V', read: (s) => s.batteryVoltage },
  gsmSignal: { unit: null, read: (s) => s.gsmSignal },
  satellites: { unit: null, read: (s) => s.satellites },
  hdop: { unit: null, read: (s) => s.hdop },
  altitude: { unit: 'm', read: (s) => s.altitude },
};

/** What a filter compares: a channel, or a raw parameter the sample carries. */
function readingOf(sample: Sample, { key }: MessageFilter, powered: boolean): number | null {
  if (key === 'ignition' && !powered) return null;
  if (Object.hasOwn(CHANNELS, key)) return CHANNELS[key].read(sample);
  return sample.params[key] ?? null;
}

export interface SeriesQuery {
  keys: string[];
  from: string | null;
  to: string | null;
  bucket?: string | null;
}

export function vehicleSeries(vehicle: VehicleResponse, query: SeriesQuery) {
  if (query.keys.length < 1 || query.keys.length > 8) return refuse('keys: 1 to 8 of them');
  const range = window(query.from, query.to, MAX_SERIES_DAYS);
  if (!range.ok) return range;

  const asked = query.bucket ? Number(query.bucket) : undefined;
  const bucketSeconds = seriesBucketSeconds(range.to - range.from, asked);
  const bucketMs = bucketSeconds * 1000;
  const trailer = vehicle.assetClass === 'UNPOWERED';

  // Four instants per bucket stand in for the rows a store would aggregate.
  const buckets: { start: number; samples: Sample[] }[] = [];
  for (
    let start = Math.floor(range.from / bucketMs) * bucketMs;
    start < range.to;
    start += bucketMs
  ) {
    const instants = new Set<number>();
    for (let i = 0; i < 4; i += 1) {
      const at = snapBack(vehicle, Math.min(start + ((i + 0.5) * bucketMs) / 4, range.to - 1));
      if (at !== null && at >= Math.max(start, range.from)) instants.add(at);
    }
    const samples = [...instants].flatMap((at) => sampleAt(vehicle, at) ?? []);
    if (samples.length > 0) buckets.push({ start, samples });
  }

  const series = query.keys.map((key) => {
    const channel = CHANNELS[key];
    const read = (s: Sample) => (channel ? channel.read(s) : (s.params[key] ?? null));
    const silent = trailer && (key === 'ignition' || key === 'fuelLevel');
    const points = silent
      ? []
      : buckets.flatMap(({ start, samples }) => {
          const values = samples.map(read).filter((v): v is number => v !== null);
          if (values.length === 0) return [];
          const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
          return [
            {
              timestamp: new Date(start).toISOString(),
              avg: Number(avg.toFixed(2)),
              min: Math.min(...values),
              max: Math.max(...values),
            },
          ];
        });
    return {
      key,
      source: channel ? ('channel' as const) : ('param' as const),
      unit: channel?.unit ?? null,
      points,
    };
  });

  return {
    ok: true as const,
    body: {
      vehicleId: vehicle.id,
      from: new Date(range.from).toISOString(),
      to: new Date(range.to).toISOString(),
      bucketSeconds,
      series,
    },
  };
}
