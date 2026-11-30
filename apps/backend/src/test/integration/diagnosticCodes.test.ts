/**
 * Fault codes through ingest (#379): a code in a message opens a
 * `diagnostic_code` event and a Detected maintenance record, stays one row
 * while it persists, and closes when a later message no longer lists it.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'diagnostic-codes-secret',
};
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'itest-379';
const IDENT = '359633100379379';
const T0 = Math.floor(Date.now() / 1000) - 3600;

let app: FastifyInstance;
let prisma: PrismaClient;
let vehicleId: string;

async function send(step: number, dtc: unknown[]) {
  const res = await app.inject({
    method: 'POST',
    url: '/webhook/flespi',
    headers: { 'x-webhook-secret': ENV.FLESPI_WEBHOOK_SECRET },
    payload: [
      {
        ident: IDENT,
        timestamp: T0 + step * 60,
        'position.latitude': 50 + step * 0.001,
        'position.longitude': 20,
        'can.dtc': dtc,
      },
    ],
  });
  expect(res.statusCode, res.body).toBe(200);
}

const codes = () =>
  prisma.diagnosticCode.findMany({ where: { vehicleId }, orderBy: { code: 'asc' } });

/** Ingest persists events after answering; wait for the rows to settle. */
async function settled<T>(read: () => Promise<T>, done: (value: T) => boolean) {
  let value = await read();
  for (let attempt = 0; attempt < 30 && !done(value); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    value = await read();
  }
  return value;
}

const events = () =>
  prisma.event.findMany({
    where: { vehicleId, type: 'DIAGNOSTIC_CODE' },
    orderBy: { timestamp: 'asc' },
  });

describeIntegration('Diagnostic codes', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await prisma.organization.deleteMany({ where: { slug: SLUG } });
    const org = await prisma.organization.create({ data: { name: 'Codes', slug: SLUG } });
    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(org.id, { ident: IDENT }),
          name: 'Codes',
          plateNumber: 'DTC 379',
          organizationId: org.id,
        },
      })
    ).id;
    await app.cache.delete('device-index:v2');
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
      await prisma.organization.deleteMany({ where: { slug: SLUG } });
    }
    await app?.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('opens an event, a code row and a detected record per new code', async () => {
    await send(0, [
      { standard: 'OBDII', code: 'P0420' },
      { standard: 'J1939', spn: 110, fmi: 0 },
    ]);

    const rows = await settled(codes, (value) => value.length === 2);
    expect(rows.map((row) => [row.code, row.isActive])).toEqual([
      ['P0420', true],
      ['SPN110/FMI0', true],
    ]);
    expect(rows[0]?.description).toMatch(/Catalyst/);

    const found = await settled(events, (value) => value.length === 2);
    expect(found).toHaveLength(2);
    expect(found.every((event) => event.endTimestamp === null)).toBe(true);

    const records = await settled(
      () => prisma.maintenanceRecord.findMany({ where: { vehicleId } }),
      (value) => value.length === 2
    );
    expect(records.map((record) => record.status)).toEqual(['DETECTED', 'DETECTED']);
    expect(records.map((record) => record.name).sort()).toEqual([
      expect.stringContaining('P0420'),
      expect.stringContaining('SPN110/FMI0'),
    ]);
  });

  it('keeps one event for a code that persists, and closes the one that clears', async () => {
    await send(1, [{ standard: 'OBDII', code: 'P0420' }]);

    const rows = await settled(codes, (value) => value.some((row) => !row.isActive));
    expect(rows.find((row) => row.code === 'SPN110/FMI0')).toMatchObject({ isActive: false });
    expect(rows.find((row) => row.code === 'P0420')).toMatchObject({ isActive: true });

    const found = await settled(events, (value) => value.some((event) => event.endTimestamp));
    expect(found).toHaveLength(2);
    expect(found.filter((event) => event.endTimestamp)).toHaveLength(1);
  });

  it('treats a message without fault codes as no news, and an empty list as all clear', async () => {
    await send(2, []);

    const rows = await settled(codes, (value) => value.every((row) => !row.isActive));
    expect(rows.every((row) => !row.isActive && row.clearedAt)).toBe(true);
    const found = await settled(events, (value) => value.every((event) => event.endTimestamp));
    expect(found.every((event) => event.endTimestamp)).toBe(true);
  });

  it('opens a fresh event when a cleared code returns', async () => {
    await send(3, [{ standard: 'OBDII', code: 'P0420' }]);

    const found = await settled(events, (value) => value.length === 3);
    expect(found).toHaveLength(3);
    expect((await codes()).find((row) => row.code === 'P0420')).toMatchObject({ isActive: true });
  });
});
