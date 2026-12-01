/**
 * The Postgres message log and sensor series, against a real database.
 *
 * Both read the open `sensors` JSONB that the typed columns leave out, and both
 * are hand-written SQL with parameter casts Postgres insists on (`->>` takes a
 * text or an integer, and an untyped parameter is neither), so a mistake here
 * fails only at runtime. Gated on RUN_INTEGRATION_TESTS like its neighbours.
 */

import type { PrismaClient } from '@prisma/client';
import { parseTelemetryTimestamp } from '@routly/shared';
import type { TelemetryStore } from 'fleet-telematics-engine';
import { createPostgresTelemetryStore } from 'fleet-telematics-engine/postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../lib/prismaClient.js';
import { prismaSqlClient } from '../../plugins/telemetry/prismaSqlClient.js';
import type { NormalizedMessage } from '../../types/index.js';

process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const IDENT = 'pg-telemetry-messages';
const BASE = new Date('2026-03-01T00:00:00.000Z');
const at = (minutes: number) => new Date(BASE.getTime() + minutes * 60_000);

function point(minutes: number, rawData: Record<string, unknown>, speed = 40) {
  return {
    ident: IDENT,
    timestamp: at(minutes),
    lat: 59.3,
    lon: 18.0,
    speed,
    course: 90,
    ignition: true,
    fuelLevel: 100 - minutes,
    rawData,
  } as unknown as NormalizedMessage;
}

describeIntegration('Postgres message log and series', () => {
  let prisma: PrismaClient;
  let telemetry: TelemetryStore;

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
    prisma = createPrismaClient();
    await prisma.$connect();
    telemetry = createPostgresTelemetryStore({ sql: prismaSqlClient(prisma), logger: console });
  });

  afterAll(async () => {
    await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
    await telemetry.insertBatch([
      point(0, { 'can.engine.rpm': 800, din1: true }),
      point(1, { 'can.engine.rpm': 1200 }, 60),
      point(2, { gsm: { signal: 25 } }, 0),
      point(3, { 'can.engine.rpm': 1600 }, 80),
    ]);
  });

  it('filters on a column and a map key before the limit, dropping messages without the key', async () => {
    const rows = await telemetry.getMessagesByIdent(IDENT, at(0), at(10), {
      limit: 10,
      where: [
        { key: 'speed', column: 'speed', op: 'gte', value: 60 },
        { key: 'can.engine.rpm', sensor: 'can.engine.rpm', op: 'gt', value: 1000 },
      ],
    });
    expect(rows.map((row) => row.timestamp)).toEqual([
      '2026-03-01T00:03:00.000Z',
      '2026-03-01T00:01:00.000Z',
    ]);

    const below = await telemetry.getMessagesByIdent(IDENT, at(0), at(10), {
      limit: 10,
      where: [{ key: 'can.engine.rpm', sensor: 'can.engine.rpm', op: 'lt', value: 100_000 }],
    });
    // Three messages carry an rpm; the fourth has none and is not "below" anything.
    expect(below).toHaveLength(3);
  });

  it('reads a text value under a key as absent, rather than failing the statement', async () => {
    // What an import or a direct insert can leave in the column: `numericMap`
    // already survives it on the way out, and `(sensors ->> key)::float8`
    // would have taken the whole query down on the way in.
    await prisma.telemetry.create({
      data: {
        ident: IDENT,
        timestamp: at(4),
        lat: 0,
        lon: 0,
        course: 0,
        ignition: 0,
        speed: 90,
        sensors: { 'can.engine.rpm': 'high' },
      },
    });

    const rows = await telemetry.getMessagesByIdent(IDENT, at(0), at(10), {
      limit: 10,
      where: [{ key: 'can.engine.rpm', sensor: 'can.engine.rpm', op: 'gt', value: 0 }],
    });
    expect(rows.map((row) => row.timestamp)).toEqual([
      '2026-03-01T00:03:00.000Z',
      '2026-03-01T00:01:00.000Z',
      '2026-03-01T00:00:00.000Z',
    ]);

    const buckets = await telemetry.getSeriesByIdent(
      IDENT,
      [{ key: 'can.engine.rpm', sensor: 'can.engine.rpm' }],
      at(0),
      at(10),
      600
    );
    expect(buckets[0].values['can.engine.rpm']).toEqual({ avg: 1200, min: 800, max: 1600 });
  });

  it('pages newest first with the open map, ISO timestamps and a cursor', async () => {
    const first = await telemetry.getMessagesByIdent(IDENT, at(0), at(10), { limit: 2 });
    expect(first.map((row) => row.timestamp)).toEqual([
      '2026-03-01T00:03:00.000Z',
      '2026-03-01T00:02:00.000Z',
    ]);
    expect(first[0].sensors).toEqual({ 'can.engine.rpm': 1600 });
    expect(first[1].sensors).toEqual({ 'gsm.signal': 25 });
    expect(first[0].speed).toBe(80);

    const next = await telemetry.getMessagesByIdent(IDENT, at(0), at(10), {
      limit: 2,
      before: parseTelemetryTimestamp(first[1].timestamp)!,
    });
    expect(next.map((row) => row.sensors)).toEqual([
      { 'can.engine.rpm': 1200 },
      { 'can.engine.rpm': 800, din1: 1 },
    ]);
  });

  it('aggregates a column and a map key per bucket, skipping buckets without the key', async () => {
    const buckets = await telemetry.getSeriesByIdent(
      IDENT,
      [
        { key: 'speed', column: 'speed' },
        { key: 'can.engine.rpm', sensor: 'can.engine.rpm' },
      ],
      at(0),
      at(4),
      120
    );

    expect(buckets.map((bucket) => bucket.timestamp)).toEqual([
      '2026-03-01T00:00:00.000Z',
      '2026-03-01T00:02:00.000Z',
    ]);
    expect(buckets[0].values).toEqual({
      speed: { avg: 50, min: 40, max: 60 },
      'can.engine.rpm': { avg: 1000, min: 800, max: 1200 },
    });
    // Minute 2 sent no rpm, so its bucket holds minute 3's alone.
    expect(buckets[1].values['can.engine.rpm']).toEqual({ avg: 1600, min: 1600, max: 1600 });
  });
});
