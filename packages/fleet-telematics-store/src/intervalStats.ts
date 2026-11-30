import type { SeriesColumn } from './index.js';

/**
 * What both backends share for sensor statistics over intervals (#265): the
 * request shape, and the reading of their result rows.
 *
 * A reading is described rather than handed over as SQL, so each backend
 * compiles it into its own dialect and neither trusts the other's text. It
 * says what `services/sensors/resolve.ts` does to one message — source chain,
 * scale and offset, calculation table, bounds, range, bit, inversion,
 * validator — so a statistic agrees with the live value of the same sensor.
 */
export interface StatReading {
  /** A typed column, or open-map keys tried in order, first present wins. */
  source: { column: SeriesColumn } | { sensors: string[] };
  /** A measurement aggregates its value; a digital sensor reads 1 when on, 0 when off. */
  kind: 'measurement' | 'digital';
  scale: number;
  offset: number;
  /** Piecewise-linear, clamped at both ends, as `calibrate` reads it. */
  calibration?: { raw: number; value: number }[];
  /** The raw reading must lie inside these, or the message reads nothing. */
  lower?: number;
  upper?: number;
  /** The value must lie inside these, or the message reads nothing. */
  min?: number;
  max?: number;
  bit?: number;
  invert?: boolean;
  /** Another sensor that must read on for this one to count. */
  validator?: Omit<StatReading, 'validator'>;
}

/** One sensor over one record's window: `[from, to]`, both ends included. */
export interface StatWindow {
  /** Echoed back as the key of the result. */
  key: string;
  ident: string;
  from: Date;
  to: Date;
  reading: StatReading;
}

/**
 * The figures for one window. Everything is null when the window holds no
 * reading; one reading gives initial = final = min = max = avg, a delta of 0
 * and no time on — there is no step to measure either across.
 */
export interface IntervalStats {
  count: number;
  initial: number | null;
  final: number | null;
  min: number | null;
  max: number | null;
  avg: number | null;
  /** Sum of the steps forward; a step backwards is a counter reset and counts 0. */
  delta: number | null;
  /** Seconds a digital sensor held on, from one message to the next. */
  onSeconds: number | null;
}
