import { drivers, groups, vehicles } from '../data';
import { dayBuckets, type LoggedTrip, totalsOf, tripsIn } from '../periodTrips';
import { seedOf } from '../window';
import { calendarDay } from './fuelDays';
import { type FuelScope, observedOn, observedOver, vehiclesInScope } from './fuelObserved';

/**
 * Fuel fixtures: consumption, cost, fills and drains.
 *
 * Distance and litres are the logbook's — the trips that began in the window,
 * each with its own fuel figure — so a vehicle's kilometres here are the sum of
 * its rows on the trips screen. Fills, drains and tank levels are read off the
 * simulated tanks, which burn the same trips (`fuelEvents.ts`).
 */

export const FUEL_PRICE = 6.49;
export const CURRENCY = 'PLN';
export const QUALITY = ['GOOD', 'GOOD', 'GOOD', 'LIMITED'] as const;

export interface FuelRow {
  groupKey: string;
  groupLabel: string;
  vehicleId: string | undefined;
  driverId: string | null;
  groupId: string | null;
  date?: string;
  fuelConsumed: number;
  distance: number;
  lPer100Km: number | null;
  avgFuelLevel: number | null;
  fuelCost: number | null;
  fillCount: number;
  drainCount: number;
  suddenDrainCount: number;
  quality: (typeof QUALITY)[number];
}

const per100 = (litres: number, km: number) => (km > 0 ? +((litres / km) * 100).toFixed(1) : null);

/** A row over the trips given; fills, drains and the tank level are added by `observed*`. */
function fuelRow(
  key: string,
  label: string,
  ids: { vehicleId?: string; driverId?: string | null },
  trips: LoggedTrip[]
): FuelRow {
  const { distanceKm, fuelLitres } = totalsOf(trips);
  return {
    groupKey: key,
    groupLabel: label,
    vehicleId: ids.vehicleId,
    driverId: ids.driverId ?? null,
    groupId: null,
    fuelConsumed: fuelLitres,
    distance: distanceKm,
    lPer100Km: per100(fuelLitres, distanceKm),
    avgFuelLevel: null,
    fuelCost: +(fuelLitres * FUEL_PRICE).toFixed(2),
    fillCount: 0,
    drainCount: 0,
    suddenDrainCount: 0,
    quality: QUALITY[Math.floor(seedOf(`${key}|quality`) * QUALITY.length)],
  };
}

const sumOf = (rows: FuelRow[]): FuelRow => {
  const fuelConsumed = rows.reduce((a, r) => a + r.fuelConsumed, 0);
  const distance = rows.reduce((a, r) => a + r.distance, 0);
  const levels = rows.flatMap((r) => (r.avgFuelLevel === null ? [] : [r.avgFuelLevel]));
  return {
    groupKey: 'TOTAL',
    groupLabel: 'Total',
    vehicleId: undefined,
    driverId: null,
    groupId: null,
    fuelConsumed: +fuelConsumed.toFixed(1),
    distance: +distance.toFixed(1),
    lPer100Km: per100(fuelConsumed, distance),
    avgFuelLevel: levels.length
      ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length)
      : null,
    fuelCost: +(fuelConsumed * FUEL_PRICE).toFixed(2),
    fillCount: rows.reduce((a, r) => a + r.fillCount, 0),
    drainCount: rows.reduce((a, r) => a + r.drainCount, 0),
    suddenDrainCount: rows.reduce((a, r) => a + r.suddenDrainCount, 0),
    quality: 'GOOD' as const,
  };
};

export function fuelOverview(groupBy = 'vehicle', from = '', to = '', scope: FuelScope = {}) {
  const inScope = vehiclesInScope(scope);
  // An asset with no tank has no fuel figures to report. Listing it would add
  // a row of zeros to every fuel screen and a flat chart to its own page,
  // which reads as a broken sensor rather than an absent one.
  const powered = vehicles.filter(
    (v) => v.assetClass !== 'UNPOWERED' && (!inScope || inScope.has(v.id))
  );
  const byVehicle = powered.map((v) =>
    observedOver(
      fuelRow(
        v.id,
        `${v.name} · ${v.plateNumber}`,
        { vehicleId: v.id, driverId: v.driverId },
        tripsIn(from, to, new Set([v.id]))
      ),
      [v.id],
      from,
      to
    )
  );
  const totals = sumOf(byVehicle);
  const ids = powered.map((v) => v.id);

  let rows: FuelRow[];
  if (groupBy === 'driver') {
    rows = drivers.flatMap((driver) => {
      const own = powered.filter((v) => v.driverId === driver.id).map((v) => v.id);
      if (own.length === 0) return [];
      const trips = tripsIn(from, to, new Set(own));
      return [
        observedOver(
          fuelRow(driver.id, driver.name, { driverId: driver.id }, trips),
          own,
          from,
          to
        ),
      ];
    });
  } else if (groupBy === 'group') {
    rows = groups.flatMap((group) => {
      const members = byVehicle.filter(
        (row) => vehicles.find((v) => v.id === row.vehicleId)?.groupId === group.id
      );
      if (members.length === 0) return [];
      const own = members.map((row) => row.vehicleId ?? '');
      return [
        observedOver(
          { ...sumOf(members), groupKey: group.id, groupLabel: group.name, groupId: group.id },
          own,
          from,
          to
        ),
      ];
    });
  } else if (groupBy === 'date') {
    rows = dayBuckets(from, to).map((day) => {
      const date = calendarDay(day.start);
      const row = fuelRow(date, date, {}, tripsIn(day.from, day.to, new Set(ids)));
      return observedOn({ ...row, date, quality: 'GOOD' }, ids, day);
    });
  } else {
    rows = byVehicle;
  }

  return {
    from,
    to,
    groupBy,
    pricePerLiter: FUEL_PRICE,
    currency: CURRENCY,
    totals,
    rows,
    pagination: { page: 1, limit: rows.length, total: rows.length, totalPages: 1 },
  };
}
