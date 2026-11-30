import type { Driver, VehicleGroup, VehiclePosition } from '@routly/shared';
import type { VehicleResponse } from '../contractSupport';
import {
  coherentDayStats,
  consumptionFor,
  odometerFor,
  roadPosition,
  tankLevelAfter,
} from '../realism';
import { faker } from '../seeded';
import { type Cat, COLORS, PICKUPS, plate, REEFERS, TRAILERS, TRUCKS, VANS } from './catalog';
import { deviceIdentities } from './deviceIdentity';
import { id, iso } from './primitives';
import { demoProfile } from './profile';

export { statusOf } from './fleetStatus';
// Twenty drivers for twenty-eight assets: the four trailers need none at all,
// and a fleet keeps a few spares nobody is assigned to. At sixteen a third of
// the vehicles opened in the demo showed "Driver —" and the relationship never
// appeared.
export const drivers: Driver[] = Array.from({ length: 20 }, () => ({
  id: id('drv'),
  name: faker.person.fullName(),
  phone: faker.phone.number(),
  email: faker.internet.email(),
  licenseNumber: faker.string.alphanumeric(9).toUpperCase(),
  licenseExpiry: iso(faker.date.future({ years: 4 })),
  driverKey: faker.string.numeric(10),
  iButtonId: null,
  isActive: faker.datatype.boolean(0.92),
  createdAt: iso(faker.date.past({ years: 2 })),
  updatedAt: iso(new Date()),
}));
const GROUP = {
  longHaul: {
    id: id('grp'),
    name: 'Long-haul',
    description: 'International tractors',
    parentId: null,
  },
  coldChain: {
    id: id('grp'),
    name: 'Cold chain',
    description: 'Refrigerated transport',
    parentId: null,
  },
  delivery: {
    id: id('grp'),
    name: 'Last-mile delivery',
    description: 'City delivery vans',
    parentId: null,
  },
  service: {
    id: id('grp'),
    name: 'Service & support',
    description: 'Field service vehicles',
    parentId: null,
  },
};
export const groups: VehicleGroup[] = Object.values(GROUP);
const PLAN: { make: string; model: string; cat: Cat; group: VehicleGroup }[] = [
  ...TRUCKS.map(([make, model]) => ({ make, model, cat: 'truck' as Cat, group: GROUP.longHaul })),
  ...REEFERS.map(([make, model]) => ({
    make,
    model,
    cat: 'reefer' as Cat,
    group: GROUP.coldChain,
  })),
  ...VANS.map(([make, model]) => ({ make, model, cat: 'van' as Cat, group: GROUP.delivery })),
  ...PICKUPS.map(([make, model]) => ({ make, model, cat: 'pickup' as Cat, group: GROUP.service })),
  // Hauled by the tractors above, and the only assets in the demo with no
  // engine of their own: they are what makes the per-class statuses visible.
  ...TRAILERS.map(([make, model]) => ({
    make,
    model,
    cat: 'trailer' as Cat,
    group: GROUP.longHaul,
  })),
];
/** Every demo position reports a heading, a fuel level (null on a trailer) and an odometer. */
type DemoPosition = VehiclePosition & { course: number; fuelLevel: number | null; mileage: number };
type DemoVehicle = VehicleResponse & {
  customFields: NonNullable<VehicleResponse['customFields']>;
  lastPosition: DemoPosition | null;
};
// The frontend marks a vehicle offline if its last position is older than
// 10 min (lib/transformers.ts), so timestamps MUST be fresh. ~10% are stale.
function makePosition(cat: Cat, fuelUsed: number): DemoPosition {
  const isTowed = cat === 'trailer';
  const stale = faker.number.float({ min: 0, max: 1 }) > 0.9;
  const minsAgo = stale
    ? faker.number.int({ min: 11, max: 240 })
    : faker.number.int({ min: 0, max: 8 });
  let speed = 0;
  let ignition = false;
  if (!stale) {
    const motion = faker.number.float({ min: 0, max: 1 });
    if (motion < 0.65) {
      // Long-haul classes are limited to 90 km/h in the EU; vans are not.
      const top = cat === 'van' || cat === 'pickup' ? 118 : 90;
      speed = faker.number.int({ min: 12, max: top });
      // A towed asset has no ignition line to report, moving or not. That is
      // what the derivation reads, so the fixture must not fake one.
      ignition = !isTowed;
    } else if (motion < 0.85) {
      ignition = !isTowed;
    }
  }
  const { lat, lon } = roadPosition();
  return {
    lat,
    lon,
    speed,
    course: faker.number.int({ min: 0, max: 359 }),
    timestamp: iso(new Date(Date.now() - minsAgo * 60_000)),
    ignition,
    fuelLevel: isTowed ? null : tankLevelAfter(fuelUsed, cat),
    mileage: odometerFor(cat),
  };
}
export const vehicles: DemoVehicle[] = PLAN.map((p, i) => {
  const driver = drivers[i] ?? null; // first 16 get a dedicated driver, rest spare
  const isTowed = p.cat === 'trailer';
  const tank = isTowed
    ? null
    : p.cat === 'truck'
      ? faker.number.int({ min: 400, max: 700 })
      : p.cat === 'reefer'
        ? faker.number.int({ min: 200, max: 300 })
        : faker.number.int({ min: 70, max: 100 });
  const speedLimit = p.cat === 'van' ? 120 : p.cat === 'pickup' ? 130 : 90;
  // Derived first: the position's fuel level depends on what the day consumed.
  const stats = coherentDayStats(p.cat);
  return {
    id: id('veh'),
    name: `${p.make} ${p.model}`,
    plateNumber: plate(),
    brand: p.make,
    model: p.model,
    year: faker.number.int({ min: 2018, max: 2024 }),
    color: faker.helpers.arrayElement(COLORS),
    vin: faker.vehicle.vin(),
    providerDeviceId: faker.string.numeric(10),
    // Two gateways, which is what a real fleet of this size looks like — and
    // what makes the commands panel honest: Traccar carries the full set,
    // Flespi carries custom text only, and the demo shows both answers. Not a
    // faker draw, so the seeded fingerprint is unaffected.
    provider: i % 4 === 0 ? 'traccar' : 'flespi',
    ident: faker.string.numeric(15),
    driverId: driver?.id ?? null,
    groupId: p.group.id,
    driver,
    group: p.group,
    assetClass: isTowed ? ('UNPOWERED' as const) : ('POWERED' as const),
    ...demoProfile(p.cat, i),
    fuelTankVolume: tank,
    initialMileage: 0,
    speedLimit,
    isActive: true,
    createdAt: iso(faker.date.past({ years: 2 })),
    updatedAt: iso(new Date()),
    lastPosition: makePosition(p.cat, stats.fuelUsed ?? 0),
    todayStats: stats,
  };
});
/** What each demo asset is, by vehicle id: which sensors it carries follows from it. */
export const categoryOf = new Map(vehicles.map((v, i) => [v.id, PLAN[i].cat]));
/** Litres per 100 km by vehicle id, spread across the class range; null on a trailer. */
export const consumptionOf = new Map(
  vehicles.map((v, i) => [v.id, consumptionFor(PLAN[i].cat, (i % 5) / 4)])
);

/**
 * Assigned vehicles per driver, in the detail shape
 * (`DriverSchema` + `vehicles[]` + `vehicleCount`, no `_count`).
 * The list shape is the bare driver + `vehicleCount` — see handlers/fleet.ts.
 */
export const driverDetails = drivers.map((driver) => {
  const assigned = vehicles
    .filter((vehicle) => vehicle.driverId === driver.id)
    .map((vehicle) => ({
      id: vehicle.id,
      name: vehicle.name,
      plateNumber: vehicle.plateNumber,
      isActive: vehicle.isActive,
    }));
  return { ...driver, vehicles: assigned, vehicleCount: assigned.length };
});

// Preserve the deterministic seed draws, then move tracker fields off the unit.
for (const vehicle of vehicles) {
  deviceIdentities.set(vehicle.id, {
    ident: vehicle.ident ?? null,
    provider: vehicle.provider ?? null,
    providerDeviceId: vehicle.providerDeviceId ?? null,
  });
  delete vehicle.ident;
  delete vehicle.provider;
  delete vehicle.providerDeviceId;
}
