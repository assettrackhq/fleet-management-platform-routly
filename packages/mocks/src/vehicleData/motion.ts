import { accumulators } from '../activity';
import type { VehicleResponse } from '../contractSupport';
import { fuelLevelOn, simulationDay } from '../operations';
import { routeAt } from '../planRoute';
import { plannedAt, planStartOf, refuelledBetween } from './planned';
import { type Kind, kindOf, noise, round } from './seed';

const CRUISE: Record<Kind, number> = { truck: 74, reefer: 62, van: 52, pickup: 66, trailer: 74 };
const BURN_L_PER_H: Record<Kind, number> = { truck: 24, reefer: 17, van: 8, pickup: 9, trailer: 0 };
const L_PER_100_KM: Record<Kind, number> = {
  truck: 30,
  reefer: 26,
  van: 11,
  pickup: 12,
  trailer: 0,
};
const IDLE_L_PER_H: Record<Kind, number> = {
  truck: 2.5,
  reefer: 3,
  van: 0.8,
  pickup: 1,
  trailer: 0,
};

/** Fifty minutes on the road, fifteen stopped — the first three of them idling. */
function phaseOf(id: string, t: number) {
  const minute = (t / 60_000 + noise(id, 0) * 65) % 65;
  return { driving: minute < 50, idling: minute >= 50 && minute < 53, minute };
}

export interface Motion {
  lat: number;
  lon: number;
  speed: number;
  course: number;
  ignition: boolean;
  fuelLevel: number | null;
  mileage: number;
  motorhours: number;
  /** For the altitude's slow swell. */
  wander: number;
  /** How warm the engine still is, 1 running to 0 long parked. */
  warmth: number;
}

const scales = new Map<string, number>();

/**
 * How many litres one litre of the base burn really is for this vehicle: the
 * week has to burn what the fuel module's fills put back, from its level the
 * night before the week to the last message's. Otherwise its fills land on a
 * tank this model has already emptied, or filled past the brim.
 */
function burnScale(vehicle: VehicleResponse, kind: Kind, base: (from: number) => number): number {
  const cached = scales.get(vehicle.id);
  if (cached !== undefined) return cached;
  const start = planStartOf(vehicle);
  const last = vehicle.lastPosition;
  const tank = vehicle.fuelTankVolume ?? 0;
  let scale = 1;
  if (start !== null && last?.fuelLevel != null && tank > 0 && kind !== 'trailer') {
    const day = simulationDay(start - 1);
    const percent = day === null ? null : fuelLevelOn(vehicle.id, day);
    const before = percent === null ? last.fuelLevel : (percent / 100) * tank;
    const lastAt = Date.parse(last.timestamp);
    const needed = refuelledBetween(vehicle.id, start, lastAt) + before - last.fuelLevel;
    const burnt = base(start);
    scale = burnt > 0 ? Math.min(2.5, Math.max(0.5, needed / burnt)) : 1;
  }
  scales.set(vehicle.id, scale);
  return scale;
}

/**
 * Inside the plan's week: where the route has it, as fast as the trip, and the
 * counters wound back from the last message by what the plan says happened
 * since — kilometres only on trips, engine time on trips and idling, fuel
 * burnt by both and put back where the fuel module has a fill.
 */
export function plannedMotion(vehicle: VehicleResponse, t: number, wobble: number): Motion | null {
  const last = vehicle.lastPosition;
  const plan = plannedAt(vehicle, t, wobble);
  const place = routeAt(vehicle.id, t);
  if (!last || !plan || !place) return null;
  const lastAt = Date.parse(last.timestamp);
  const now = plannedAt(vehicle, lastAt) ?? plan;
  const kind = kindOf(vehicle);
  const powered = kind !== 'trailer';
  const kmBack = now.km - plan.km;
  const tank = vehicle.fuelTankVolume ?? 0;
  const base = (from: number) => {
    const then = plannedAt(vehicle, from) ?? plan;
    const km = now.km - then.km;
    return (
      (km * L_PER_100_KM[kind]) / 100 + ((now.idleMs - then.idleMs) / 3.6e6) * IDLE_L_PER_H[kind]
    );
  };
  const burnt = base(t) * burnScale(vehicle, kind, base);
  const litres = (last.fuelLevel ?? 0) + burnt - refuelledBetween(vehicle.id, t, lastAt);
  return {
    lat: place.lat,
    lon: place.lon,
    speed: plan.speed,
    course: place.course,
    ignition: powered && plan.type !== 'parking',
    fuelLevel:
      powered && last.fuelLevel != null && tank > 0
        ? round(Math.min(tank, Math.max(tank * 0.03, litres)), 1)
        : null,
    mileage: round((last.mileage ?? 0) - kmBack, 1),
    motorhours: round(accumulators(vehicle.id).engineHours - (now.onMs - plan.onMs) / 3.6e6, 1),
    wander: plan.km / 40,
    warmth: plan.type === 'parking' ? Math.exp(-plan.intoMs / 2_400_000) : 1,
  };
}

/**
 * Before the plan's week: the old curves, anchored where the week begins so
 * the counters do not jump at its edge. Fifty minutes driving in every sixty-five.
 */
export function curvedMotion(vehicle: VehicleResponse, t: number, wobble: number): Motion | null {
  const last = vehicle.lastPosition;
  if (!last) return null;
  const start = planStartOf(vehicle);
  const anchorAt = start ?? Date.parse(last.timestamp);
  const anchor = (start !== null && plannedMotion(vehicle, start, 0)) || {
    lat: last.lat,
    lon: last.lon ?? 0,
    fuelLevel: last.fuelLevel ?? null,
    mileage: last.mileage ?? 0,
    motorhours: accumulators(vehicle.id).engineHours,
  };
  const id = vehicle.id;
  const kind = kindOf(vehicle);
  const hoursBack = (anchorAt - t) / 3_600_000;
  const { driving, idling } = phaseOf(id, t);
  const tank = vehicle.fuelTankVolume ?? 0;
  const wander = hoursBack / 6 + noise(id, 3) * 6;
  return {
    lat: round(anchor.lat + 0.03 * Math.sin(wander), 5),
    lon: round(anchor.lon + 0.05 * Math.cos(wander), 5),
    speed: driving
      ? round(CRUISE[kind] + 14 * Math.sin(t / 420_000 + noise(id, 1) * 6) + 8 * wobble)
      : 0,
    course: round((noise(id, 2) * 360 + t / 20_000) % 360),
    ignition: kind !== 'trailer' && (driving || idling),
    fuelLevel:
      anchor.fuelLevel !== null && tank > 0
        ? round(anchor.fuelLevel + ((BURN_L_PER_H[kind] * hoursBack * 0.75) % (tank * 0.6)), 1)
        : null,
    mileage: round(anchor.mileage - CRUISE[kind] * hoursBack * 0.75, 1),
    motorhours: round(anchor.motorhours - hoursBack * 0.8, 1),
    wander,
    warmth: driving || idling ? 1 : 0.4,
  };
}
