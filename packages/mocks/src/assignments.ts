import { drivers, vehicles } from './data';
import { fixtureUuid } from './fixtureUuid';

/**
 * The driver assignments: who was behind the wheel of which unit, and when.
 *
 * Kept apart from `activity.ts` because the logbook reads them too (see
 * `rota.ts`): a trip in the hours a driver was on a neighbour's unit is that
 * driver's, and their own unit drove without them.
 */

const iso = (d: Date) => d.toISOString();
const minutesAgo = (n: number) => iso(new Date(Date.now() - n * 60_000));

/** Deterministic pick, so two loads of the demo tell the same story. */
const pick = <T>(list: T[], seed: number): T => list[seed % list.length];

type DemoDriver = (typeof drivers)[number];
type DemoVehicle = (typeof vehicles)[number];

function assignment(
  n: number,
  driver: DemoDriver,
  vehicle: DemoVehicle,
  startedAt: string,
  endedAt: string | null
) {
  return {
    id: fixtureUuid(`asg_demo_${n}`),
    vehicleId: vehicle.id,
    driverId: driver.id,
    startedAt,
    endedAt,
    source: n % 3 === 0 ? ('DEVICE_KEY' as const) : ('MANUAL' as const),
    createdAt: startedAt,
    Driver: { id: driver.id, name: driver.name },
    Vehicle: { id: vehicle.id, name: vehicle.name, plateNumber: vehicle.plateNumber },
  };
}

// Every paired unit is on an open interval today with its own driver, so a
// driver on a unit always has a start. Spare units carry no history at all.
const paired = vehicles.filter((vehicle) => vehicle.driver);
const openPairs = paired;

/** Who was behind the wheel, and when. Newest first, so an open row is current. */
export const driverAssignments = [
  ...openPairs.map((vehicle, index) => {
    const driver = drivers.find((candidate) => candidate.id === vehicle.driver?.id) as DemoDriver;
    return assignment(index, driver, vehicle, minutesAgo(60 * (index + 2)), null);
  }),
  // Yesterday's shift on the neighbouring unit, for the recent-stints list.
  ...openPairs.slice(0, 12).map((vehicle, index) => {
    const driver = drivers.find((candidate) => candidate.id === vehicle.driver?.id) as DemoDriver;
    const previous = pick(paired, index + 1);
    return assignment(
      openPairs.length + index,
      driver,
      previous,
      minutesAgo(60 * (32 + index)),
      minutesAgo(60 * (24 + index))
    );
  }),
];
