import { drivers, groups, vehicles } from '../data';
import { calendarDay } from '../operations/fuelDays';
import { dayBuckets, type LoggedTrip, tripsIn } from '../periodTrips';

export interface Source {
  id: string;
  name: string;
  trips: LoggedTrip[];
  vehicleIds: Set<string>;
  from: string;
  to: string;
}

export function sourcesOf(rowGroupBy: string, from: string, to: string): Source[] {
  const ownedBy = (keep: (v: (typeof vehicles)[number]) => boolean) =>
    new Set(vehicles.filter(keep).map((v) => v.id));
  const source = (id: string, name: string, vehicleIds: Set<string>, start = from, end = to) => ({
    id,
    name,
    trips: tripsIn(start, end, vehicleIds),
    vehicleIds,
    from: start,
    to: end,
  });
  if (rowGroupBy === 'DRIVER') {
    // The trips each driver drove, on whichever unit: drivers share them (`rota.ts`).
    return drivers.map((d) => {
      const all = source(
        d.id,
        d.name,
        ownedBy(() => true)
      );
      const trips = all.trips.filter((trip) => trip.driverId === d.id);
      return { ...all, trips, vehicleIds: new Set(trips.map((trip) => trip.vehicleId)) };
    });
  }
  if (['DATE', 'DAY', 'WEEK', 'MONTH'].includes(rowGroupBy)) {
    const all = ownedBy(() => true);
    return dayBuckets(from, to).map((day) => {
      const date = calendarDay(day.start);
      return source(date, date, all, day.from, day.to);
    });
  }
  if (rowGroupBy === 'VEHICLE_GROUP') {
    return groups.map((g) =>
      source(
        g.id,
        g.name,
        ownedBy((v) => v.groupId === g.id)
      )
    );
  }
  return vehicles.map((v) => source(v.id, v.name, new Set([v.id])));
}
