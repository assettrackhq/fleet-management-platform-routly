import { COMPANY, DEMO_USER, faker, groups, id, iso, vehicles } from '../data';
import { CURRENCY, FUEL_PRICE } from './fuel';

/** Admin fixtures: users and their grants, the signed-in profile, preferences, settings, branding. */

export const adminUsers = [
  { role: 'ADMIN', name: 'Demo Admin', email: 'demo@routly.app' },
  { role: 'MANAGER', name: faker.person.fullName(), email: faker.internet.email() },
  { role: 'MANAGER', name: faker.person.fullName(), email: faker.internet.email() },
  ...Array.from({ length: 4 }, () => ({
    role: 'USER',
    name: faker.person.fullName(),
    email: faker.internet.email(),
  })),
].map((u, i) => ({
  id: i === 0 ? DEMO_USER.id : id('usr'),
  email: u.email,
  name: u.name,
  role: u.role,
  isActive: true,
  createdAt: iso(faker.date.past({ years: 1 })),
  updatedAt: iso(new Date()),
  organization: { id: COMPANY.id, name: COMPANY.name, slug: COMPANY.slug },
}));

export const grantUsers = adminUsers
  .filter((u) => u.role === 'USER')
  .map((u) => ({ id: u.id, name: u.name, email: u.email }));

/**
 * Who may see what.
 *
 * A user with no grants sees the whole fleet; a grant narrows them to what is
 * listed. The demo gives the first restricted user a couple of vehicles and the
 * second a whole group, because that is the distinction the page exists to
 * make — and with nothing granted the panel was blank whichever user you
 * picked.
 */
export const grantsByUser: Record<
  string,
  {
    userId: string;
    vehicleGrants: {
      id: string;
      vehicleId: string;
      vehicle: { id: string; name: string; plateNumber: string | null };
      createdAt: string;
    }[];
    groupGrants: {
      id: string;
      groupId: string;
      group: { id: string; name: string };
      createdAt: string;
    }[];
  }
> = Object.fromEntries(
  grantUsers.map((user, index) => {
    const granted = index === 0 ? vehicles.slice(0, 3) : index === 1 ? [] : vehicles.slice(3, 5);
    const grantedGroups = index === 1 ? groups.slice(0, 1) : [];
    return [
      user.id,
      {
        userId: user.id,
        vehicleGrants: granted.map((vehicle) => ({
          id: id('grv'),
          vehicleId: vehicle.id,
          vehicle: { id: vehicle.id, name: vehicle.name, plateNumber: vehicle.plateNumber },
          createdAt: iso(faker.date.recent({ days: 60 })),
        })),
        groupGrants: grantedGroups.map((group) => ({
          id: id('grg'),
          groupId: group.id,
          group: { id: group.id, name: group.name },
          createdAt: iso(faker.date.recent({ days: 60 })),
        })),
      },
    ];
  })
);

export const userProfile = {
  id: DEMO_USER.id,
  email: DEMO_USER.email,
  name: DEMO_USER.name,
  role: 'ADMIN',
  organizationId: COMPANY.id,
  organization: { id: COMPANY.id, name: COMPANY.name, slug: COMPANY.slug },
  createdAt: DEMO_USER.createdAt,
  updatedAt: DEMO_USER.updatedAt,
};

const notifPrefs = {
  speeding: true,
  harsh: true,
  idle: false,
  geofence: true,
  trip: false,
  maintenance: true,
  fuel: true,
};
export const userPreferences = {
  // Null until the user drags a column: the contract requires the keys.
  fleetColumns: null,
  tableColumns: null,
  pageLayouts: null,
  language: 'en',
  timezone: 'Europe/Warsaw',
  dateFormat: 'YYYY-MM-DD',
  timeFormat: '24h',
  distanceUnit: 'km',
  speedUnit: 'km/h',
  volumeUnit: 'L',
  mapStyle: 'auto',
  mapZoom: 11,
  showTraffic: false,
  clusterMarkers: true,
  notifications: {
    inApp: { ...notifPrefs },
    email: { ...notifPrefs, idle: false },
    emailDigest: 'daily',
  },
};

export const statusSettings = {
  offlineThresholdMinutes: 10,
  defaultOfflineThresholdMinutes: 10,
  isCustom: false,
};
export const fuelSettings = {
  pricePerLiter: FUEL_PRICE,
  currency: CURRENCY,
  defaultPricePerLiter: 6.49,
  defaultCurrency: 'PLN',
  isCustom: false,
};

export const branding = {
  logoUrl: undefined,
  primaryColor: '#65a30d',
  secondaryColor: '#0ea5e9',
  companyName: COMPANY.name,
  companyAddress: 'ul. Towarowa 28, 00-839 Warszawa',
  companyPhone: '+48 22 555 01 23',
  companyEmail: 'dispatch@routly.app',
  footerText: 'Routly Logistics — fleet operations',
  showPageNumbers: true,
  showGeneratedDate: true,
};

export const groupsTree = groups.map((g) => ({
  id: g.id,
  name: g.name,
  description: g.description ?? null,
  vehicleCount: vehicles.filter((v) => v.groupId === g.id).length,
  children: [],
}));

/**
 * Panels that would otherwise fall through to the generic `{ data: [], pagination }`
 * fallback, which fails every one of their contracts. Each answers the shape
 * its backend route documents — derived from the seed where there is
 * something to derive, static where the panel is configuration.
 */

/** Every value of the backend `AuditAction` enum. */
export const auditActions = [
  'auth.login.success',
  'auth.login.failure',
  'auth.logout',
  'auth.token.refresh',
  'user.created',
  'user.updated',
  'user.deleted',
  'user.role.changed',
  'vehicle.created',
  'vehicle.updated',
  'vehicle.deleted',
  'settings.changed',
  'branding.updated',
  'report.generated',
  'report.exported',
  'data.exported',
  'apikey.created',
  'apikey.revoked',
  'webhook.configured',
  'device.command.sent',
  'partner.created',
  'partner.updated',
  'partner.deleted',
  'partner.credential.set',
  'partner.credential.removed',
  'partner.inventory.synced',
  'device.allocated',
  'device.deallocated',
];

export * from './adminMonitoring';
