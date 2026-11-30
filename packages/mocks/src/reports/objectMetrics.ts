import { vehicles } from '../data';
import { costOf, type DrivingViolation, getBase, scoreOf } from '../driving/fixtures';
import { tripEco } from '../eco';
import { lazy } from '../lazy';
import { filterFuelEvents } from '../operations/fuelEvents';
import { totalsOf } from '../periodTrips';
import { activities } from '../timeline';
import type { Source } from './objectSources';

const towed = new Set(vehicles.filter((v) => v.assetClass === 'UNPOWERED').map((v) => v.id));
const violationsOf = lazy(() => {
  const byTrip = new Map<string, DrivingViolation[]>();
  for (const v of getBase().flatMap((b) => b.violations)) {
    byTrip.set(v.tripId, [...(byTrip.get(v.tripId) ?? []), v]);
  }
  return byTrip;
});
/** The idle interval that follows a trip, by `vehicleId|begin`, in seconds. */
const idleAfter = lazy(
  () =>
    new Map(
      activities
        .filter((a) => a.type === 'idle' && a.end !== null)
        .map((a) => [
          `${a.vehicleId}|${a.begin}`,
          (Date.parse(a.end ?? a.begin) - Date.parse(a.begin)) / 1000,
        ])
    )
);

export function metricsOf(s: Source) {
  const totalDistance = totalsOf(s.trips).distanceKm;
  const violations = s.trips.flatMap((t) => violationsOf().get(t.id) ?? []);
  const count = (criterion: DrivingViolation['criterion']) =>
    violations.filter((v) => v.criterion === criterion).length;
  const idles = s.trips.flatMap((t) => idleAfter().get(`${t.vehicleId}|${t.endTime}`) ?? []);
  const eco = s.trips.flatMap((t) => tripEco(t)?.score ?? []);
  const fuel = filterFuelEvents({ from: s.from, to: s.to, vehicleIds: s.vehicleIds });
  const drains = fuel.filter((e) => e.type === 'FUEL_DRAIN').length;
  const speedingCount = count('speeding');
  const harsh = {
    harshAccelerationCount: count('harsh-acceleration'),
    harshBrakingCount: count('harsh-braking'),
    harshCorneringCount: count('harsh-cornering'),
  };
  // A row of trailers alone has no engine to idle and no tank to fill.
  const engineless = s.vehicleIds.size > 0 && [...s.vehicleIds].every((id) => towed.has(id));
  return {
    id: s.id,
    name: s.name,
    tripCount: s.trips.length,
    totalDistance,
    maxSpeed: s.trips.reduce((fastest, t) => Math.max(fastest, t.maxSpeed), 0),
    ecoScore: eco.length
      ? Math.round((eco.reduce((a, b) => a + b, 0) / eco.length) * 100) / 100
      : null,
    // The Driving Score report's figure: the summed violation cost against distance.
    drivingScore: scoreOf(
      totalDistance,
      violations.reduce((sum, v) => sum + costOf(v), 0)
    ),
    speedingCount,
    ...harsh,
    idleCount: engineless ? null : idles.length,
    // Minutes, as the backend sums IDLE_END durations.
    totalIdleDuration: engineless ? null : Math.round(idles.reduce((a, b) => a + b, 0) / 60),
    fuelFillCount: engineless ? null : fuel.length - drains,
    fuelDrainCount: engineless ? null : drains,
  };
}

export type ReportRow = ReturnType<typeof metricsOf>;
