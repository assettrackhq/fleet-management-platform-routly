import { driverAssignments } from './assignments';
import { drivers, vehicles } from './data';
import type { VehicleDay } from './dayPlan';

/**
 * Who drove a vehicle at a moment of the plan, as the logbook records it.
 *
 * A trip does not simply carry its vehicle's paired driver: a driver's trips
 * would be exactly one vehicle's and the eco-driving rankings by driver and by
 * vehicle the same list under two sets of names. Drivers here work a
 * rota instead: paired units are crewed two by two, and on every third past
 * day the two drivers swap units. Today keeps the pairing, which is what the
 * open assignments and the "current driver" say.
 *
 * The assignment intervals come first: a trip that begins inside one is its
 * driver's, and a driver on another unit's shift is not also driving their
 * own — that trip has no driver, as a unit moved without a key does.
 *
 * "On another unit's shift" is a span of time, not an instant: a rota trip
 * that begins just before a shift elsewhere starts is still under way when it
 * does, and a shift's last trip runs on past the shift's end. Checking only
 * the trip's first moment put one driver on two units at once.
 */

const DAY_MS = 86_400_000;

const paired = vehicles.filter((vehicle) => vehicle.driver);
const slotOf = new Map(paired.map((vehicle, index) => [vehicle.id, index]));
const crewOf = (driverId: string) => {
  const driver = drivers.find((candidate) => candidate.id === driverId);
  return driver ? { id: driver.id, name: driver.name } : null;
};

/** The rota's driver for a vehicle's day: its own, or its crew mate's on a swap day. */
function rostered(vehicleId: string, dayStart: number, today: boolean) {
  const slot = slotOf.get(vehicleId);
  if (slot === undefined) return null;
  const mate = paired[slot ^ 1];
  const day = Math.floor(dayStart / DAY_MS);
  const swap = !today && mate !== undefined && (day + (slot >> 1)) % 3 === 0;
  const driver = (swap ? mate : paired[slot]).driver;
  return driver ? { id: driver.id, name: driver.name } : null;
}

const shifts = driverAssignments.map((row) => ({
  vehicleId: row.vehicleId,
  driverId: row.driverId,
  start: Date.parse(row.startedAt),
  end: row.endedAt === null ? Number.POSITIVE_INFINITY : Date.parse(row.endedAt),
}));

/**
 * The plan's crewing: `driverOf(vehicleId, dayStart, today, begin, end)` names
 * who drove the span `[begin, end)` of that vehicle's day (`end: null` while
 * the span is still going on).
 */
export function crewing(plan: VehicleDay[]) {
  // How long each shift keeps its driver on its unit: to its end, or to the
  // end of the last trip that began inside it, whichever is later.
  const busy = shifts.map((shift) => ({
    ...shift,
    until: plan
      .filter((day) => day.vehicleId === shift.vehicleId)
      .flatMap((day) => day.spans)
      .filter((span) => span.type === 'trip' && span.begin >= shift.start && span.begin < shift.end)
      .reduce((until, trip) => Math.max(until, trip.end ?? Number.POSITIVE_INFINITY), shift.end),
  }));

  return function driverOf(
    vehicleId: string,
    dayStart: number,
    today: boolean,
    begin: number,
    end: number | null
  ) {
    const shift = shifts.find(
      (row) => row.vehicleId === vehicleId && row.start <= begin && begin < row.end
    );
    if (shift) return crewOf(shift.driverId);
    const driver = rostered(vehicleId, dayStart, today);
    if (!driver) return null;
    const last = end ?? Number.POSITIVE_INFINITY;
    const elsewhere = busy.some(
      (row) =>
        row.driverId === driver.id &&
        row.vehicleId !== vehicleId &&
        row.start < last &&
        begin < row.until
    );
    return elsewhere ? null : driver;
  };
}
