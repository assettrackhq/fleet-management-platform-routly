import { CENTER, faker, id, iso, near, vehicles } from '../data';

/** The geofences the demo company has drawn, and the events recorded inside them. */

const GF_COLORS = [
  '#65a30d',
  '#0ea5e9',
  '#a855f7',
  '#f59e0b',
  '#ef4444',
  '#14b8a6',
  '#6366f1',
  '#ec4899',
  '#84cc16',
];
const GF_DEFS: [string, string][] = [
  ['Baza Warszawa-Praga', 'DEPOT'],
  ['Magazyn centralny', 'WAREHOUSE'],
  ['Klient: Biedronka DC', 'CUSTOMER'],
  ['Klient: Lidl RDC', 'CUSTOMER'],
  ['Klient: Amazon WRO1', 'CUSTOMER'],
  ['Stacja Orlen A2', 'GAS_STATION'],
  ['Serwis MAN Nadarzyn', 'SERVICE_CENTER'],
  ['Strefa zakazu – centrum', 'NO_GO_ZONE'],
  ['Plac budowy S7', 'WORK_SITE'],
];

export const geofences = GF_DEFS.map(([name, category], i) => ({
  id: id('geo'),
  name,
  description: null,
  type: 'CIRCLE',
  geometry: null,
  centerLat: near(CENTER.lat, 0.18),
  centerLon: near(CENTER.lon, 0.26),
  radius: faker.number.int({ min: 150, max: 1200 }),
  color: GF_COLORS[i % GF_COLORS.length],
  category,
  speedLimit: category === 'NO_GO_ZONE' ? null : faker.helpers.arrayElement([null, 30, 50]),
  alertOnEnter: true,
  alertOnExit: category === 'CUSTOMER',
  alertMinDwell: null,
  alertMaxDwell: null,
  activeStartTime: null,
  activeEndTime: null,
  activeDays: [1, 2, 3, 4, 5],
  applyToAll: category !== 'CUSTOMER',
  isActive: true,
  groupId: null,
  group: null,
  vehicleCount: faker.number.int({ min: 0, max: 24 }),
  eventCount: faker.number.int({ min: 0, max: 140 }),
  createdAt: iso(faker.date.past({ years: 1 })),
  updatedAt: iso(new Date()),
}));

export function geofenceEvents(geofenceId: string) {
  return Array.from({ length: faker.number.int({ min: 4, max: 14 }) }, () => {
    const v = faker.helpers.arrayElement(vehicles);
    return {
      id: id('gfe'),
      geofenceId,
      vehicleId: v.id,
      vehicle: { id: v.id, name: v.name, plateNumber: v.plateNumber },
      eventType: faker.helpers.arrayElement(['ENTER', 'EXIT', 'SPEEDING_IN_ZONE'] as const),
      timestamp: iso(faker.date.recent({ days: 7 })),
      lat: near(CENTER.lat, 0.05),
      lon: near(CENTER.lon, 0.07),
      speed: faker.number.int({ min: 0, max: 80 }),
      dwellMinutes: faker.number.int({ min: 1, max: 120 }),
      createdAt: iso(new Date()),
    };
  });
}
