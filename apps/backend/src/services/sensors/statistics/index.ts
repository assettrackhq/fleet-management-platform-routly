import {
  parseSensorStatKey,
  type SensorStatistic,
  type SensorStatKey,
  type SensorType,
} from '@routly/shared';
import type { TelemetryStore } from 'fleet-telematics-store';
import type { IntervalStats, StatWindow } from '../../../plugins/telemetry/intervalStats.js';
import { identsAt } from '../../devices/identWindows.js';
import { builtInSourceFor, type SensorStatSource, statSourceFor } from './reading.js';
import { type SensorUnitDeps, sensorRowsByVehicle } from './units.js';

export { capturedSensorValues } from './capture.js';
export { sensorStatsParam, sensorStatsResponseSchema } from './schema.js';

/**
 * Sensor statistics for records with a unit and a time window (#265): a
 * trip, an activity, an event, a report row.
 *
 * Every record and requested sensor type becomes one window, and the windows
 * go to the store in batches — one query per batch, never one per row. A
 * record, a statistic and the unit's sensor of that type decide nothing more
 * than which column of that window's figures is answered.
 *
 * A unit's mapping may fill speed or mileage without a sensor row (#327): a
 * configured sensor of the type still wins, and otherwise the built-in column
 * is read, as an event's captured values read it.
 */

/** What sensor statistics need; a full Fastify app satisfies it. */
interface SensorStatsDeps extends SensorUnitDeps {
  telemetry: TelemetryStore;
}

export interface StatRecord {
  id: string;
  vehicleId: string;
  from: Date;
  /** Null for a moment rather than a period: it has no window to read. */
  to: Date | null;
}

interface SensorStatValue {
  value: number | null;
  unit: string | null;
}

export type SensorStatValues = Record<string, SensorStatValue>;

const NONE: SensorStatValue = { value: null, unit: null };

function pick(stats: IntervalStats | undefined, statistic: SensorStatistic): number | null {
  if (!stats) return null;
  switch (statistic) {
    case 'timeOn':
      return stats.onSeconds;
    case 'delta':
      return stats.delta;
    default:
      return stats[statistic];
  }
}

/** Three decimals: float noise from the sums would otherwise reach the screen. */
const rounded = (value: number | null) => (value === null ? null : Math.round(value * 1000) / 1000);

export async function sensorStatistics(
  fastify: SensorStatsDeps,
  records: StatRecord[],
  keys: SensorStatKey[]
): Promise<Map<string, SensorStatValues>> {
  const out = new Map<string, SensorStatValues>();
  const parsed = keys.flatMap((key) => {
    const pair = parseSensorStatKey(key);
    return pair ? [{ key, ...pair }] : [];
  });
  if (records.length === 0 || parsed.length === 0) return out;

  const types = [...new Set(parsed.map((p) => p.type))];
  const units = await sensorRowsByVehicle(fastify, [...new Set(records.map((r) => r.vehicleId))]);

  const sources = new Map<string, SensorStatSource | null>();
  const sourceOf = (vehicleId: string, type: SensorType) => {
    const id = `${vehicleId}|${type}`;
    if (!sources.has(id)) {
      const unit = units.get(vehicleId);
      const source =
        statSourceFor(unit?.rows ?? [], type) ??
        (unit?.builtIn.includes(type) ? builtInSourceFor(type) : null);
      sources.set(id, source);
    }
    return sources.get(id) ?? null;
  };

  // The tracker that was in the vehicle when the record began; the one it has
  // now only if nothing changed since.
  const idents = await identsAt(
    fastify.prisma,
    records.map((record) => ({ vehicleId: record.vehicleId, at: record.from }))
  );
  const windows: StatWindow[] = [];
  for (const [index, record] of records.entries()) {
    const ident = idents[index];
    if (!ident || !record.to) continue;
    for (const type of types) {
      const source = sourceOf(record.vehicleId, type);
      if (!source) continue;
      windows.push({
        key: `${record.id}|${type}`,
        ident,
        from: record.from,
        to: record.to,
        reading: source.reading,
      });
    }
  }

  const figures =
    windows.length > 0 ? await fastify.telemetry.getIntervalStatsByIdent(windows) : new Map();

  for (const record of records) {
    const values: SensorStatValues = {};
    for (const { key, type, statistic } of parsed) {
      const source = sourceOf(record.vehicleId, type);
      if (!source || !record.to) {
        values[key] = NONE;
        continue;
      }
      values[key] = {
        value: rounded(pick(figures.get(`${record.id}|${type}`), statistic)),
        unit: statistic === 'timeOn' ? 's' : source.unit,
      };
    }
    out.set(record.id, values);
  }
  return out;
}
