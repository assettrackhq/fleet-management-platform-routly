import {
  CAPTURE_LOOKBACK_SECONDS,
  type CapturedSensorValues,
  SENSOR_TYPES,
  type SensorType,
} from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import type { StatWindow } from '../../../plugins/telemetry/intervalStats.js';
import { identsAt } from '../../devices/identWindows.js';
import { builtInSourceFor, statSourceFor } from './reading.js';
import { sensorRowsByVehicle } from './units.js';

/**
 * Sensor values at the moment of an event (#267), for the event types whose
 * output asks for them.
 *
 * The rule: the unit's first sensor of the type, read the way the statistics
 * read it, in the last message at or before the event and no older than
 * `CAPTURE_LOOKBACK_SECONDS`. That is the `final` of the window
 * `[at − lookback, at]`, so the statistics' query answers it and a captured
 * value agrees with the statistic of the same sensor. Nothing in the window,
 * no such sensor, or one SQL cannot read (virtual, a validator it cannot
 * read) captures null — never a figure from some older message.
 *
 * A built-in field (speed, mileage) the unit's ingest fills without a sensor
 * row reads the message's own value from its column (#324); a configured
 * sensor of the type still wins.
 */

export interface EventMoment {
  /** Echoed back as the key of the result. */
  id: string;
  vehicleId: string;
  at: Date;
  types: readonly SensorType[];
}

const rounded = (value: number | null) => (value === null ? null : Math.round(value * 1000) / 1000);

const defaultUnit = (type: SensorType) => (SENSOR_TYPES[type] as { unit?: string }).unit ?? null;

export async function capturedSensorValues(
  fastify: FastifyInstance,
  moments: EventMoment[]
): Promise<Map<string, CapturedSensorValues>> {
  const out = new Map<string, CapturedSensorValues>();
  const wanted = moments.filter((moment) => moment.types.length > 0);
  if (wanted.length === 0) return out;

  const units = await sensorRowsByVehicle(fastify, [...new Set(wanted.map((m) => m.vehicleId))]);
  // The tracker that was in the vehicle at that moment, not the one it has now.
  const idents = await identsAt(
    fastify.prisma,
    wanted.map((moment) => ({ vehicleId: moment.vehicleId, at: moment.at }))
  );
  const windows: StatWindow[] = [];
  const plans = wanted.map((moment, index) => {
    const unit = units.get(moment.vehicleId);
    const ident = idents[index];
    const reads = moment.types.map((type) => {
      const source =
        ident && unit
          ? (statSourceFor(unit.rows, type) ??
            (unit.builtIn.includes(type) ? builtInSourceFor(type) : null))
          : null;
      const key = `${moment.id}|${type}`;
      if (source && ident) {
        windows.push({
          key,
          ident,
          from: new Date(moment.at.getTime() - CAPTURE_LOOKBACK_SECONDS * 1000),
          to: moment.at,
          reading: source.reading,
        });
      }
      return { type, key, unit: source ? source.unit : defaultUnit(type), read: source !== null };
    });
    return { id: moment.id, reads };
  });

  const figures =
    windows.length > 0 ? await fastify.telemetry.getIntervalStatsByIdent(windows) : new Map();

  for (const plan of plans) {
    const values: CapturedSensorValues = {};
    for (const { type, key, unit, read } of plan.reads) {
      const value = read ? rounded(figures.get(key)?.final ?? null) : null;
      values[type] = { value, unit };
    }
    out.set(plan.id, values);
  }
  return out;
}
