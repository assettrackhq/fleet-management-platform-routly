import { CENTER, vehicles } from '../data';
import { PLAN_DAYS } from '../dayPlan';
import { fixtureUuid } from '../fixtureUuid';
import { logbook } from '../timeline';
import { seedOf } from '../window';

/**
 * Fills and drains, from a simulated tank per vehicle.
 *
 * These were thirty-four events drawn at random — a 420-litre fill on a van
 * with a 90-litre tank, none at all on most days — so the fuel screen had
 * nothing to plot and the events table contradicted the fleet beside it. Each
 * vehicle now burns through its own tank day by day and fills up when it runs
 * low, the way a fleet actually does, and the counts and fuel levels the
 * overview reports are read off the same simulation.
 *
 * It draws from `seedOf` rather than the shared seeded generator: the fleet's
 * plates depend on the order of every draw before them, and a hundred days of
 * tank arithmetic is not something to thread through that.
 *
 * Each day burns the fuel of the trips the vehicle began that day, so the
 * fills keep pace with the logbook. The simulation covers the days the plan has
 * trips for (and the one its first local day may start in): before them
 * nothing was driven, so nothing was burnt, filled or drained. A trailer has no
 * tank and is not simulated at all.
 */

const DAY = 86_400_000;
const SIMULATED_DAYS = PLAN_DAYS + 1;

const midnight = (time: number) => {
  const date = new Date(time);
  date.setUTCHours(0, 0, 0, 0);
  return date.getTime();
};

/** Day 0 of the simulation, at UTC midnight; the last day is today. */
const simulationStart = midnight(Date.now()) - (SIMULATED_DAYS - 1) * DAY;

export interface FuelEventFixture {
  id: string;
  type: 'FUEL_FILL' | 'FUEL_DRAIN';
  timestamp: string;
  vehicleId: string;
  vehicleName: string;
  driverName: string | null;
  lat: number;
  lon: number;
  volume: number;
  data: Record<string, unknown>;
}

interface Simulation {
  levels: Map<string, number[]>;
  events: FuelEventFixture[];
}

let simulation: Simulation | null = null;

function simulate(): Simulation {
  if (simulation) return simulation;
  const levels = new Map<string, number[]>();
  const events: FuelEventFixture[] = [];

  const burnt = new Map<string, number>();
  for (const trip of logbook) {
    const day = simulationDay(Date.parse(trip.startTime));
    if (day === null || trip.fuelUsed === null) continue;
    const key = `${trip.vehicleId}|${day}`;
    burnt.set(key, (burnt.get(key) ?? 0) + trip.fuelUsed);
  }

  for (const [index, vehicle] of vehicles.entries()) {
    if (vehicle.assetClass === 'UNPOWERED') continue;
    // Left to chance, a week without a single drain is common — and a drain is
    // what this screen exists to show. Two vehicles always have a recent one.
    const stagedDrainDay = index % 9 === 4 ? SIMULATED_DAYS - 2 - (index % 4) : -1;
    const tank = vehicle.fuelTankVolume ?? 200;
    const daily: number[] = [];
    let litres = tank * (0.45 + seedOf(`${vehicle.id}start`) * 0.4);

    for (let day = 0; day < SIMULATED_DAYS; day++) {
      const dayStart = simulationStart + day * DAY;
      // Seeded by the calendar date, not the day's index, so a fill drawn on
      // 3 October stays on 3 October as the window slides forward.
      const date = new Date(dayStart).toISOString().slice(0, 10);
      const roll = seedOf(`${vehicle.id}|${date}`);
      litres = Math.max(litres - (burnt.get(`${vehicle.id}|${day}`) ?? 0), tank * 0.04);

      const at = (salt: string, fromHour: number, toHour: number) => {
        const hour = fromHour + seedOf(`${vehicle.id}|${date}|${salt}`) * (toHour - fromHour);
        return dayStart + hour * 3_600_000;
      };
      const push = (type: FuelEventFixture['type'], time: number, volume: number, extra = {}) => {
        if (time > Date.now()) return;
        events.push({
          id: fixtureUuid(
            `fev_${Math.floor(seedOf(`${vehicle.id}|${date}|${type}`) * 1e9).toString(36)}`
          ),
          type,
          timestamp: new Date(time).toISOString(),
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          driverName: vehicle.driver?.name ?? null,
          lat: vehicle.lastPosition?.lat ?? CENTER.lat,
          lon: vehicle.lastPosition?.lon ?? CENTER.lon,
          volume: Math.round(volume),
          data: extra,
        });
      };

      // Rare, and mostly at night in a yard: a drain is the reading a fleet
      // manager opens this screen for, so the demo has a few and not dozens.
      const drainRoll = seedOf(`${vehicle.id}|${date}|drain`);
      const isStaged = day === stagedDrainDay;
      if ((drainRoll < 0.02 || isStaged) && litres > tank * 0.3) {
        const isSudden = isStaged || drainRoll < 0.009;
        const volume = tank * (isSudden ? 0.12 + roll * 0.15 : 0.04 + roll * 0.05);
        const previousLevel = Math.round(litres);
        litres -= volume;
        push('FUEL_DRAIN', at('drain-time', 0, 5), volume, {
          drainAmount: Math.round(volume),
          drainType: isSudden ? 'sudden' : 'gradual',
          // The tank either side, in litres, as the detector records them.
          previousLevel,
          newLevel: Math.round(litres),
        });
      }

      const threshold = 0.22 + seedOf(`${vehicle.id}|${date}|low`) * 0.14;
      if (litres < tank * threshold) {
        const target = tank * (0.9 + seedOf(`${vehicle.id}|${date}|full`) * 0.1);
        const volume = target - litres;
        const previousLevel = Math.round(litres);
        litres = target;
        push('FUEL_FILL', at('fill-time', 6, 20), volume, {
          fillAmount: Math.round(volume),
          previousLevel,
          newLevel: Math.round(litres),
        });
      }

      daily.push(Math.round((litres / tank) * 100));
    }
    levels.set(vehicle.id, daily);
  }

  events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  simulation = { levels, events };
  return simulation;
}

/** Every simulated fill and drain, newest first. */
const allFuelEvents = () => simulate().events;

/** The day index of a timestamp, or null outside the simulated span. */
export function simulationDay(time: number): number | null {
  const day = Math.floor((time - simulationStart) / DAY);
  return day >= 0 && day < SIMULATED_DAYS ? day : null;
}

/** A vehicle's fuel level, in per cent of its tank, at the end of a simulated day. */
export function fuelLevelOn(vehicleId: string, day: number): number | null {
  return simulate().levels.get(vehicleId)?.[day] ?? null;
}

export interface FuelEventFilters {
  from?: string;
  to?: string;
  type?: string | null;
  vehicleIds?: Set<string> | null;
  minVolume?: number | null;
  suddenOnly?: boolean;
}

/** The events a query asks for, newest first, as the API filters them. */
export function filterFuelEvents(filters: FuelEventFilters): FuelEventFixture[] {
  const from = filters.from ? Date.parse(filters.from) : Number.NEGATIVE_INFINITY;
  const to = filters.to ? Date.parse(filters.to) : Number.POSITIVE_INFINITY;
  return allFuelEvents().filter((event) => {
    const time = Date.parse(event.timestamp);
    if (time < from || time > to) return false;
    if (filters.type && event.type !== filters.type) return false;
    if (filters.vehicleIds && !filters.vehicleIds.has(event.vehicleId)) return false;
    if (filters.minVolume && event.volume < filters.minVolume) return false;
    if (filters.suddenOnly && event.data.drainType !== 'sudden') return false;
    return true;
  });
}
