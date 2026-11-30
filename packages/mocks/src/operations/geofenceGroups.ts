import { CENTER, faker, id, iso, near, vehicles } from '../data';
import { geofences } from './geofences';

/** Geofence groups, and the visits a single geofence has recorded. */

const GG_DEFS: [string, string][] = [
  ['Customers', '#0ea5e9'],
  ['Depots & warehouses', '#65a30d'],
  ['No-go zones', '#ef4444'],
];
export const geofenceGroups = GG_DEFS.map(([name, color]) => ({
  id: id('ggr'),
  name,
  description: null,
  color,
  geofenceCount: faker.number.int({ min: 1, max: 5 }),
  createdAt: iso(faker.date.past({ years: 1 })),
  updatedAt: iso(new Date()),
}));

export function geofenceVisits(geofenceId: string) {
  const g = geofences.find((x) => x.id === geofenceId);
  const visits = Array.from({ length: faker.number.int({ min: 3, max: 10 }) }, () => {
    const v = faker.helpers.arrayElement(vehicles);
    const enter = faker.date.recent({ days: 7 });
    const dur = faker.number.int({ min: 5, max: 180 });
    const exit = new Date(enter.getTime() + dur * 60_000);
    return {
      vehicleId: v.id,
      vehicle: { id: v.id, name: v.name, plateNumber: v.plateNumber },
      enterTime: iso(enter),
      exitTime: iso(exit),
      enterLat: near(CENTER.lat, 0.05),
      enterLon: near(CENTER.lon, 0.07),
      exitLat: near(CENTER.lat, 0.05),
      exitLon: near(CENTER.lon, 0.07),
      durationMinutes: dur,
    };
  });
  return {
    geofenceId,
    geofenceName: g?.name ?? 'Zone',
    from: '',
    to: '',
    visits,
    totalVisits: visits.length,
    totalEvents: visits.length * 2,
    limited: false,
  };
}
