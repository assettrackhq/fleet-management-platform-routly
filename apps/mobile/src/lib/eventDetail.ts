import i18n from '@/i18n';
import type { Event } from '@/types';
import { type MetricFormatters, num, READERS, str } from './eventMetricReaders';

/**
 * What an event is, beyond its name: when it ran, where it ran, and the two or
 * three figures that make it worth a row.
 *
 * `describeEvent` in `lib/event.ts` answers the feed's question — one line of
 * prose under a title. The timeline asks a different one. Every event in this
 * system has a time, a place and a handful of measurements, and a timeline that
 * shows only the first is a list of words with clocks beside them.
 *
 * The shapes are not uniform, and the one thing worth knowing is that a span
 * event is stored end-first: the calculators stamp `timestamp` with the moment
 * it *finished* and put the start in `data.startTimestamp`, while the position
 * on the event itself is where it *began*. TRIP_END is the only one that also
 * records where it ended, in `data.endLat` / `data.endLon` — the idle, speeding
 * and dwell calculators keep one point, so those rows show one. Reading the
 * event's own timestamp as a start, which is the obvious thing to do, dates
 * every trip and every speeding stretch to the moment it was over.
 */

interface Point {
  lat: number;
  lon: number;
}

export interface EventSpan {
  /** When it began — `data.startTimestamp` where there is one. */
  startedAt: string;
  /** When it ended, or null for an event that happened at an instant. */
  endedAt: string | null;
  from: Point | null;
  to: Point | null;
}

export interface EventMetric {
  key: string;
  label: string;
  value: string;
}

export type { MetricFormatters };

function point(lat: unknown, lon: unknown): Point | null {
  const latitude = num(lat);
  const longitude = num(lon);
  if (latitude === undefined || longitude === undefined) return null;
  // A tracker with no fix reports the island in the Gulf of Guinea.
  if (latitude === 0 && longitude === 0) return null;
  return { lat: latitude, lon: longitude };
}

export function eventSpan(event: Event): EventSpan {
  const data = event.data ?? {};
  const start = str(data.startTimestamp);

  return {
    startedAt: start ?? event.timestamp,
    // Either the column the API sends, or — for the calculators that record
    // the start in `data` instead — the event's own stamp, which is the end.
    endedAt: event.endTimestamp ?? (start ? event.timestamp : null),
    from: point(event.lat, event.lon),
    to: point(data.endLat, data.endLon),
  };
}

const BY_TYPE: Record<string, readonly string[]> = {
  TRIP_END: ['duration', 'distance', 'avgSpeed', 'maxSpeed'],
  SPEEDING_START: ['speed', 'limit'],
  SPEEDING_END: ['duration', 'maxSpeed', 'over', 'limit'],
  IDLE_END: ['duration'],
  GEOFENCE_ENTER: ['zone'],
  GEOFENCE_EXIT: ['zone', 'duration'],
  GEOFENCE_DWELL_MIN: ['zone', 'dwell'],
  GEOFENCE_DWELL_MAX: ['zone', 'dwell'],
  GEOFENCE_SPEEDING: ['zone', 'speed', 'limit'],
  HARSH_ACCELERATION: ['speed', 'force'],
  HARSH_BRAKING: ['speed', 'force'],
  HARSH_CORNERING: ['speed', 'force'],
  FUEL_FILL: ['added', 'level'],
  FUEL_DRAIN: ['lost', 'level', 'speed'],
  LOW_FUEL: ['reading'],
  STOP: ['duration'],
  PARKING: ['duration'],
  ENGINE_HOURS: ['reading'],
};

/**
 * What to try when the type is not in the table above.
 *
 * `EventType` is a plain string on the API — the configurable trigger engine
 * can emit one nothing here has heard of — so an unknown type is a row to fill
 * in as best we can, not a row to leave blank.
 */
const FALLBACK = ['duration', 'distance', 'speed', 'zone', 'reading'] as const;

export function eventMetrics(event: Event, fmt: MetricFormatters): EventMetric[] {
  const data = event.data ?? {};
  const keys = BY_TYPE[event.type] ?? FALLBACK;

  return keys.flatMap((key) => {
    const value = READERS[key]?.(data, fmt);
    if (value === undefined) return [];
    return [{ key, label: i18n.t(`timeline.metric.${key}` as 'timeline.metric.duration'), value }];
  });
}
