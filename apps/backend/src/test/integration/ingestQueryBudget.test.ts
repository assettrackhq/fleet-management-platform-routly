/**
 * What one ingest batch costs the database (#495): the same handful of
 * round trips for 100 points from 20 vehicles as for one point, because the
 * batch context, the profiles and the calculator state are each read or
 * written once per batch rather than once per vehicle or per kind.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runWebhookPipeline } from '../../services/ingest/processing.js';
import type { RawMessage, TelemetryProvider } from '../../services/telemetry-providers/types.js';
import type { NormalizedMessage } from '../../types/index.js';
import { installed } from '../deviceRows.js';
import { countQueries } from '../queryBudget.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.CLICKHOUSE_MOCK = 'false';
process.env.TELEMETRY_BACKEND = 'postgres';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const VEHICLES = 20;
const POINTS_PER_VEHICLE = 5;
const BUDGET = 8;
const SLUG = 'test-ingest-query-budget';
const RUN = Date.now().toString(36);
const BASE = Date.now() - 3_600_000;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;

const ident = (n: number) => `budget-${RUN}-${n}`;

const provider = {
  id: 'budget-provider',
  name: 'Budget provider',
  verifyAuth: () => null,
  parsePayload: (body: unknown) => body as RawMessage[],
  extractDeviceKey: (msg: RawMessage) => ({ ident: String(msg.ident) }),
  normalize: (msg: RawMessage) =>
    ({
      ident: String(msg.ident),
      timestamp: new Date(Number(msg.timestamp)),
      lat: 59.3 + Number(msg.step) * 0.001,
      lon: 18.0,
      altitude: null,
      speed: Number(msg.step) % 2 === 0 ? 0 : 50,
      course: 90,
      satellites: 10,
      hdop: 1,
      positionValid: true,
      ignition: true,
      movement: true,
      gsmSignal: null,
      batteryVoltage: null,
      externalVoltage: null,
      fuelLevel: 50,
      mileage: 1000 + Number(msg.step),
      rawData: {},
    }) as NormalizedMessage,
} as unknown as TelemetryProvider;

/** `perVehicle` points from each of the first `vehicles` vehicles, `round` batches in. */
function batch(vehicles: number, perVehicle: number, round: number): RawMessage[] {
  const messages: RawMessage[] = [];
  for (let step = 0; step < perVehicle; step++) {
    for (let v = 0; v < vehicles; v++) {
      messages.push({
        ident: ident(v),
        step,
        timestamp: BASE + (round * perVehicle + step) * 60_000,
      } as unknown as RawMessage);
    }
  }
  return messages;
}

const run = (messages: RawMessage[]) =>
  countQueries(prisma, (client) =>
    runWebhookPipeline({ ...app, prisma: client } as FastifyInstance, provider, messages)
  );

describeIntegration('Ingest batch query budget', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'Ingest budget', slug: SLUG },
    });
    orgId = org.id;
    for (let n = 0; n < VEHICLES; n++) {
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: ident(n) }),
          name: `Budget ${n}`,
          plateNumber: `IB-${n}`,
          organizationId: orgId,
        },
      });
    }
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.event.deleteMany({ where: { organizationId: orgId } });
    await prisma.activity.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await prisma.device.deleteMany({ where: { ident: { startsWith: `budget-${RUN}` } } });
    await prisma.telemetry.deleteMany({ where: { ident: { startsWith: `budget-${RUN}` } } });
    if (app) await app.close();
  });

  it('costs the same for 100 points from 20 vehicles as for 1 point', async () => {
    await run(batch(VEHICLES, 1, 0));
    const one = await run(batch(1, 1, 1));
    const many = await run(batch(VEHICLES, POINTS_PER_VEHICLE, 2));

    expect(many.result.errors).toBe(0);
    expect(one.queries).toBeLessThanOrEqual(BUDGET);
    expect(many.queries).toBeLessThanOrEqual(BUDGET);
  });
});
