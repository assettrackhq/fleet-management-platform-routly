import { faker, iso, vehicles } from '../data';
import { identityOf } from '../data/deviceIdentity';

const secondsSince = (timestamp: string | null | undefined) =>
  timestamp == null
    ? null
    : Math.max(0, Math.round((Date.now() - new Date(timestamp).getTime()) / 1000));

export function fleetHealth() {
  const stale = vehicles.filter((v) => (secondsSince(v.lastPosition?.timestamp) ?? 0) > 24 * 3600);
  const fresh = vehicles.filter((v) => !stale.includes(v));
  const since = new Date(Date.now() - 7 * 86_400_000);
  return {
    ingest: null,
    unclaimed: [],
    silent: stale.slice(0, 10).map((v) => ({ id: v.id, name: v.name, ident: identityOf(v).ident })),
    freshness: fresh.slice(0, 50).map((v) => ({
      id: v.id,
      name: v.name,
      ident: identityOf(v).ident,
      lastSeen: v.lastPosition?.timestamp ?? iso(new Date()),
      secondsSince: secondsSince(v.lastPosition?.timestamp) ?? 0,
      messages: faker.number.int({ min: 10, max: 5000 }),
    })),
    window: { days: 7, since: iso(since) },
    counts: {
      unclaimed: 0,
      silent: stale.length,
      reporting: fresh.length,
    },
  };
}

export const retentionInfo = {
  telemetry: {
    store: 'clickhouse',
    days: 7,
    reason: 'TTL toDateTime(timestamp) + INTERVAL 7 DAY',
  },
  tables: [
    {
      table: 'telemetry',
      rows: 1_250_000,
      oldest: iso(new Date(Date.now() - 7 * 86_400_000)),
      days: 7,
      reason: 'telemetry TTL',
      expired: 0,
    },
  ],
  pruningEnabled: true,
  expiredTotal: 0,
};

const TOGGLEABLE_MODULES = [
  'alerts',
  'reports',
  'kpi',
  'geofences',
  'drivers',
  'fuel',
  'ecoDriving',
  'maintenance',
];

export const moduleSettings = {
  modules: TOGGLEABLE_MODULES,
  enabled: Object.fromEntries(TOGGLEABLE_MODULES.map((m) => [m, true])),
};
