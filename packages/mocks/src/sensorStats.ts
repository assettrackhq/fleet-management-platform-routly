import { parseSensorStatKey, type SensorStatistic, type SensorType } from '@routly/shared';
import { type Cat, categoryOf, consumptionOf, vehicles } from './data';
import { seedOf } from './window';

/**
 * Sensor statistics over a record's window (#265), as `?sensorStats=` answers
 * them on the trips list and the events journal.
 *
 * Derived from the record itself so the columns agree with the rest of the
 * row: a trip's fuel consumed is its own `fuelUsed`, its sensor mileage its
 * distance, its engine time its duration. Which sensors a unit has follows
 * from what it is — a trailer has no engine and answers nothing for one, a
 * pickup has no CAN fuel counter, only a reefer has a cold-room probe.
 */

/** What the unit was doing over the window. */
type Kind = 'moving' | 'idle' | 'parked';

export interface StatWindow {
  id: string;
  vehicleId: string;
  /** Seconds; null for a moment, which has no window to read. */
  durationS: number | null;
  distanceKm: number;
  kind: Kind;
  /** The trip's own fuel figure, when the row has one. */
  fuelUsed?: number | null;
  personal?: boolean;
}

type Figures = Partial<Record<SensorStatistic, number>>;
type Equipped = Partial<Record<SensorType, { unit: string; figures: (w: StatWindow) => Figures }>>;

const round = (value: number, digits = 1) => Number(value.toFixed(digits));
const tankOf = new Map(vehicles.map((v) => [v.id, v.fuelTankVolume]));

function fuelConsumed(w: StatWindow): number {
  if (w.fuelUsed != null) return w.fuelUsed;
  const hours = (w.durationS ?? 0) / 3600;
  if (w.kind === 'idle') return round(hours * (1 + seedOf(`${w.id}|idle`) * 1.5));
  if (w.kind === 'parked') return 0;
  return round((w.distanceKm * (consumptionOf.get(w.vehicleId) ?? 0)) / 100);
}

const engineOn = (w: StatWindow) => (w.kind === 'parked' ? 0 : (w.durationS ?? 0));

function equipment(cat: Cat): Equipped {
  const powered = cat !== 'trailer';
  const s = (w: StatWindow, salt: string) => seedOf(`${w.id}|${salt}`);
  const out: Equipped = {
    mileage: {
      unit: 'km',
      figures: (w) => {
        const initial = round(40_000 + s(w, 'odo') * 150_000);
        const delta = round(w.distanceKm * (1 + s(w, 'odo-drift') * 0.02));
        return { initial, final: round(initial + delta), delta };
      },
    },
    external_voltage: {
      unit: 'V',
      figures: (w) => ({ min: round((engineOn(w) > 0 ? 13.6 : 12.3) + s(w, 'v') * 0.3, 2) }),
    },
  };
  if (cat === 'truck' || cat === 'trailer') {
    out.load_weight = {
      unit: 'kg',
      figures: (w) => {
        const initial = Math.round(4_000 + s(w, 'load') * 18_000);
        const unloaded = w.kind === 'parked' ? s(w, 'unload') * 0.5 : 0;
        return { initial, final: Math.round(initial * (1 - unloaded)) };
      },
    };
  }
  if (cat === 'trailer' || cat === 'reefer') {
    out.cargo_door = {
      unit: 's',
      figures: (w) => ({
        timeOn: w.kind === 'parked' ? Math.round((w.durationS ?? 0) * s(w, 'cargo') * 0.4) : 0,
      }),
    };
  }
  if (!powered) return out;

  out.ignition = { unit: 's', figures: (w) => ({ timeOn: engineOn(w) }) };
  out.engine_hours = { unit: 'h', figures: (w) => ({ delta: round(engineOn(w) / 3600, 2) }) };
  out.rpm = {
    unit: 'rpm',
    figures: (w) => {
      if (w.kind === 'parked') return { max: 0, avg: 0 };
      if (w.kind === 'idle') return { max: 900, avg: Math.round(650 + s(w, 'rpm') * 100) };
      const top = cat === 'pickup' || cat === 'van' ? 3_200 : 1_700;
      return { max: Math.round(top + s(w, 'rpm') * 500), avg: Math.round(top * 0.65) };
    },
  };
  out.engine_temperature = {
    unit: '°C',
    figures: (w) => ({ max: Math.round(engineOn(w) > 600 ? 86 + s(w, 'eng') * 8 : 35) }),
  };
  out.fuel_level = {
    unit: 'L',
    figures: (w) => {
      const tank = tankOf.get(w.vehicleId) ?? 80;
      const initial = round(tank * (0.35 + s(w, 'level') * 0.6));
      const final = round(Math.max(5, initial - fuelConsumed(w)));
      return { initial, final, min: round(Math.max(0, final - s(w, 'slosh') * 1.5)) };
    },
  };
  // A CAN fuel counter: not on the pickups, which report a tank level only.
  if (cat !== 'pickup') {
    out.fuel_consumed = {
      unit: 'L',
      figures: (w) => {
        const initial = round(10_000 + s(w, 'counter') * 90_000);
        const delta = fuelConsumed(w);
        return { initial, final: round(initial + delta), delta };
      },
    };
  }
  if (cat === 'van' || cat === 'reefer') {
    out.door = {
      unit: 's',
      figures: (w) => ({
        timeOn: w.kind === 'moving' ? 0 : Math.round((w.durationS ?? 0) * s(w, 'door') * 0.3),
      }),
    };
  }
  if (cat === 'pickup' || cat === 'van') {
    out.private_use = {
      unit: 's',
      figures: (w) => ({ timeOn: w.personal ? (w.durationS ?? 0) : 0 }),
    };
  }
  if (cat === 'reefer') {
    out.temperature = {
      unit: '°C',
      figures: (w) => {
        const min = round(-20 + s(w, 'cold') * 2);
        const opened = w.kind === 'parked' ? 4 + s(w, 'warm') * 4 : 1.5;
        return { initial: min + 1, final: min + 1.5, min, max: round(min + opened), avg: min + 1 };
      },
    };
  }
  return out;
}

/** The sensor types a unit carries, as its category equips it. */
export function equippedTypes(vehicleId: string): SensorType[] {
  return Object.keys(equipment(categoryOf.get(vehicleId) ?? 'van')) as SensorType[];
}

/**
 * One sensor's reading at a moment (#267), from the same figures the
 * statistics read: what a window of no length starts and ends on. An on/off
 * sensor reads 1 when the moment's window would hold it on.
 */
export function sensorReadingAt(
  window: Pick<StatWindow, 'id' | 'vehicleId' | 'kind'>,
  type: SensorType
): { value: number | null; unit: string | null } | null {
  const sensor = equipment(categoryOf.get(window.vehicleId) ?? 'van')[type];
  if (!sensor) return null;
  const figures = sensor.figures({ ...window, durationS: 60, distanceKm: 0 });
  if (figures.timeOn !== undefined) return { value: figures.timeOn > 0 ? 1 : 0, unit: null };
  const value = figures.final ?? figures.initial ?? figures.min ?? figures.max ?? null;
  return { value, unit: sensor.unit };
}

export function sensorStatsFor(
  window: StatWindow,
  keys: readonly string[]
): Record<string, { value: number | null; unit: string | null }> {
  const kit = equipment(categoryOf.get(window.vehicleId) ?? 'van');
  const out: Record<string, { value: number | null; unit: string | null }> = {};
  for (const key of keys) {
    const pair = parseSensorStatKey(key);
    const sensor = pair ? kit[pair.type] : undefined;
    if (!pair || !sensor) {
      out[key] = { value: null, unit: null };
      continue;
    }
    const value =
      window.durationS === null ? null : (sensor.figures(window)[pair.statistic] ?? null);
    out[key] = { value, unit: pair.statistic === 'timeOn' ? 's' : sensor.unit };
  }
  return out;
}

/** The `?sensorStats=` list, or null when the request asked for none. */
export function requestedStats(request: Request): string[] | null {
  const raw = new URL(request.url).searchParams.get('sensorStats');
  const keys =
    raw
      ?.split(',')
      .map((key) => key.trim())
      .filter(Boolean) ?? [];
  return keys.length > 0 ? keys : null;
}
