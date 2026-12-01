/**
 * Shared setup for the interval statistics tests: the telemetry fixture, the
 * reading and window builders, and the drivers (Postgres, and ClickHouse when
 * CLICKHOUSE_TEST_URL is set) the fixture is loaded into. The ident is fresh
 * per test file, so parallel parts never share rows.
 */

import { createClient } from '@clickhouse/client';
import type { PrismaClient } from '@prisma/client';
import type { StatReading, StatWindow, TelemetryStore } from 'fleet-telematics-engine';
import { createClickhouseTelemetryStore } from 'fleet-telematics-engine/clickhouse';
import { createPostgresTelemetryStore } from 'fleet-telematics-engine/postgres';
import { afterAll, beforeAll } from 'vitest';
import { createPrismaClient } from '../../lib/prismaClient.js';
import { prismaSqlClient } from '../../plugins/telemetry/prismaSqlClient.js';
import type { NormalizedMessage } from '../../types/index.js';

process.env.NODE_ENV = 'test';

// A fresh ident per run: ClickHouse drops a batch it has already seen, even after its rows are deleted.
const IDENT = `interval-stats-${Date.now().toString(36)}`;
// Yesterday, not a fixed date: the table's TTL removes rows older than its retention.
const BASE = new Date(
  `${new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)}T00:00:00.000Z`
);
const at = (minutes: number) => new Date(BASE.getTime() + minutes * 60_000);

function point(minutes: number, rawData: Record<string, unknown>, ignition = true) {
  return {
    ident: IDENT,
    timestamp: at(minutes),
    lat: 59.3,
    lon: 18.0,
    speed: 40,
    course: 90,
    ignition,
    fuelLevel: 50,
    mileage: 1000 + minutes,
    rawData,
  } as unknown as NormalizedMessage;
}

/**
 * `fc` a fuel-consumed counter that resets between minute 2 and 3; `door` an
 * input that is on from minute 1 to 3 and again from 30, after a gap longer
 * than the 15 minutes a state may hold; `t` a temperature probe; `din` a
 * bitmask with bit 2 set at minute 0. Ignition is off at minute 1.
 */
const FIXTURE = [
  point(0, { fc: 100, door: 0, t: 5, din: 4 }),
  point(1, { fc: 110, door: 1, t: 7, din: 0 }, false),
  point(2, { fc: 120, door: 1, t: 9, din: 0 }),
  point(3, { fc: 3, door: 0 }),
  point(4, { fc: 8, door: 0 }),
  point(30, { fc: 20, door: 1 }),
  point(60, { fc: 25, door: 0 }),
];

export const open = (sensors: string[], over: Partial<StatReading> = {}): StatReading => ({
  source: { sensors },
  kind: 'measurement',
  scale: 1,
  offset: 0,
  ...over,
});
export const digital = (sensors: string[], over: Partial<StatReading> = {}) =>
  open(sensors, { kind: 'digital', ...over });

export const win = (key: string, from: number, to: number, reading: StatReading): StatWindow => ({
  key,
  ident: IDENT,
  from: at(from),
  to: at(to),
  reading,
});

interface Driver {
  name: string;
  telemetry: TelemetryStore;
  close: () => Promise<void>;
}

async function drivers(): Promise<Driver[]> {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  const prisma: PrismaClient = createPrismaClient();
  await prisma.$connect();
  await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
  const postgres = createPostgresTelemetryStore({ sql: prismaSqlClient(prisma), logger: console });
  await postgres.insertBatch(FIXTURE);
  const list: Driver[] = [
    {
      name: 'postgres',
      telemetry: postgres,
      close: async () => {
        await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
        await prisma.$disconnect();
      },
    },
  ];

  const url = process.env.CLICKHOUSE_TEST_URL;
  if (url) {
    const client = createClient({ url, database: 'routly' });
    await client.command({
      query: `ALTER TABLE telemetry DELETE WHERE ident = '${IDENT}'`,
      clickhouse_settings: { mutations_sync: '1' },
    });
    const clickhouse = createClickhouseTelemetryStore({ client, logger: console });
    await clickhouse.insertBatch(FIXTURE);
    list.push({ name: 'clickhouse', telemetry: clickhouse, close: () => client.close() });
  }
  return list;
}

/** Loads the fixture into every driver for the file and runs windows on each. */
export function intervalStatsFixture() {
  let list: Driver[] = [];

  beforeAll(async () => {
    list = await drivers();
  });

  afterAll(async () => {
    for (const driver of list) await driver.close();
  });

  return async (windows: StatWindow[]) =>
    Promise.all(
      list.map(async (driver) => ({
        name: driver.name,
        stats: await driver.telemetry.getIntervalStatsByIdent(windows),
      }))
    );
}
