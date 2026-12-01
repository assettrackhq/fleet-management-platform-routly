/**
 * The two telemetry stores under one set of fixtures: Postgres always, and
 * ClickHouse when CLICKHOUSE_TEST_URL is set. Shared by the store contract
 * suites, so what counts as "both backends" is decided once.
 */

import { createClient } from '@clickhouse/client';
import type { PrismaClient } from '@prisma/client';
import type { TelemetryStore } from 'fleet-telematics-engine';
import { createClickhouseTelemetryStore } from 'fleet-telematics-engine/clickhouse';
import { createPostgresTelemetryStore } from 'fleet-telematics-engine/postgres';
import { createPrismaClient } from '../../../lib/prismaClient.js';
import { prismaSqlClient } from '../../../plugins/telemetry/prismaSqlClient.js';
import type { NormalizedMessage } from '../../../types/index.js';

const RUN = Date.now().toString(36);
export const ident = (name: string) => `contract-${RUN}-${name}`;
const NOW = Date.now();
export const at = (minutesAgo: number) => new Date(NOW - minutesAgo * 60_000);

export function point(name: string, minutesAgo: number, over: Partial<NormalizedMessage> = {}) {
  return {
    ident: ident(name),
    timestamp: at(minutesAgo),
    lat: 59.3,
    lon: 18,
    speed: 40,
    course: 90,
    ignition: true,
    fuelLevel: 50,
    mileage: 1000,
    altitude: 12,
    satellites: 9,
    hdop: 1.1,
    gsmSignal: 20,
    batteryVoltage: 4,
    externalVoltage: 13.5,
    rawData: {},
    ...over,
  } as unknown as NormalizedMessage;
}

export interface Driver {
  name: string;
  telemetry: TelemetryStore;
  close: () => Promise<void>;
}

export async function drivers(): Promise<Driver[]> {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  const prisma: PrismaClient = createPrismaClient();
  await prisma.$connect();
  const list: Driver[] = [
    {
      name: 'postgres',
      telemetry: createPostgresTelemetryStore({ sql: prismaSqlClient(prisma), logger: console }),
      close: async () => {
        await prisma.telemetry.deleteMany({ where: { ident: { startsWith: `contract-${RUN}` } } });
        await prisma.telemetryHourly.deleteMany({
          where: { ident: { startsWith: `contract-${RUN}` } },
        });
        await prisma.$disconnect();
      },
    },
  ];

  const url = process.env.CLICKHOUSE_TEST_URL;
  if (url) {
    const client = createClient({ url, database: 'routly' });
    list.push({
      name: 'clickhouse',
      telemetry: createClickhouseTelemetryStore({ client, logger: console }),
      close: async () => {
        await client.command({
          query: `ALTER TABLE telemetry DELETE WHERE ident LIKE 'contract-${RUN}%'`,
          clickhouse_settings: { mutations_sync: '1' },
        });
        await client.close();
      },
    });
  }
  return list;
}
