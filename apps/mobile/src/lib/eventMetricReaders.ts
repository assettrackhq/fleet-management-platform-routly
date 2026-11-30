import { formatDuration } from './format';

/**
 * Distance, volume and speed in the unit the reader chose.
 *
 * Passed in rather than read from the store here: the store is a hook and this
 * is not, and a component that reads the unit itself re-renders when it
 * changes. Taken from the store directly, a timeline already on screen would
 * keep kilometres until something else happened to redraw it.
 */
export interface MetricFormatters {
  distance: (km: number) => string;
  volume: (litres: number) => string;
  speed: (kmh: number) => string;
}

type Data = Record<string, unknown>;

export const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

export const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

/**
 * The figures each kind of event carries, in the order they are worth reading.
 *
 * A reader per measurement rather than a branch per event type: half of these
 * appear under three or four types each, and the version with a `switch` had
 * the same four lines of speed handling written out five times.
 */
export const READERS: Record<string, (data: Data, fmt: MetricFormatters) => string | undefined> = {
  // The calculators call it `duration`; the configurable trigger engine
  // `durationSeconds`.
  duration: (data) => {
    const seconds = num(data.duration) ?? num(data.durationSeconds);
    return seconds !== undefined && seconds > 0 ? formatDuration(seconds) : undefined;
  },
  distance: (data, fmt) => {
    const km = num(data.distance);
    return km !== undefined && km > 0 ? fmt.distance(km) : undefined;
  },
  maxSpeed: (data, fmt) => {
    const kmh = num(data.maxSpeed);
    return kmh !== undefined ? fmt.speed(kmh) : undefined;
  },
  avgSpeed: (data, fmt) => {
    const kmh = num(data.avgMovingSpeed) ?? num(data.avgSpeed);
    return kmh !== undefined ? fmt.speed(kmh) : undefined;
  },
  speed: (data, fmt) => {
    const kmh = num(data.speed) ?? num(data.currentSpeed);
    return kmh !== undefined ? fmt.speed(kmh) : undefined;
  },
  limit: (data, fmt) => {
    const kmh = num(data.threshold) ?? num(data.zoneSpeedLimit) ?? num(data.limit);
    return kmh !== undefined ? fmt.speed(kmh) : undefined;
  },
  over: (data, fmt) => {
    const kmh = num(data.maxExcessSpeed) ?? num(data.excessSpeed);
    return kmh !== undefined && kmh > 0 ? fmt.speed(kmh) : undefined;
  },
  force: (data) => {
    const g = num(data.gForce);
    return g !== undefined ? `${g.toFixed(2)} g` : undefined;
  },
  added: (data, fmt) => {
    const litres = num(data.fillAmount) ?? num(data.volume);
    return litres !== undefined && litres > 0 ? fmt.volume(litres) : undefined;
  },
  lost: (data, fmt) => {
    const litres = num(data.drainAmount) ?? num(data.volume);
    return litres !== undefined && litres > 0 ? fmt.volume(litres) : undefined;
  },
  // Two readings rather than a change: "90 → 42 L" says both how much is gone
  // and how much is left, and the second is the one that decides what to do.
  level: (data, fmt) => {
    const before = num(data.previousLevel);
    const after = num(data.newLevel);
    if (before === undefined || after === undefined) return undefined;
    return `${fmt.volume(before)} → ${fmt.volume(after)}`;
  },
  zone: (data) => str(data.geofenceName),
  dwell: (data) => {
    const minutes = num(data.dwellMinutes);
    return minutes !== undefined ? formatDuration(minutes * 60) : undefined;
  },
  /** A threshold trigger states itself: LOW_FUEL is `value` against `threshold`. */
  reading: (data) => {
    const value = num(data.value);
    if (value === undefined) return undefined;
    const parameter = str(data.parameter);
    const text = parameter ? `${parameter} ${value}` : String(value);
    const threshold = num(data.threshold);
    return threshold !== undefined ? `${text} / ${threshold}` : text;
  },
};
