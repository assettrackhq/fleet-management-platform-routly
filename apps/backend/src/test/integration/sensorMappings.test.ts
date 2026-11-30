/**
 * The three rungs a sensor name resolves down, against a real database.
 *
 * Merging is by sensor name and nearest wins. Getting that wrong is invisible:
 * a vehicle keeps reporting, every calculator keeps running, and one sensor
 * quietly reads the wrong device parameter.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { invalidateMappings, resolveMappings } from '../../services/sensors/mappings.js';
import { installed } from '../deviceRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.CLICKHOUSE_MOCK = 'false';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let vehicleId: string;

/** Every family this test writes to, so a second run starts clean. */
const TOUCHED = ['teltonika', 'queclink'];

/** As stored; the schema fills `invert` in on the way through. */
const digital = (source: string) => ({ type: 'digital' as const, sources: [source] });
/** As resolved, which is what the reader sees. */
const resolvedDigital = (source: string) => ({ ...digital(source), invert: false });

describeIntegration('Sensor mappings', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-sensor-mappings' },
      update: {},
      create: { name: 'Sensor mappings', slug: 'test-sensor-mappings' },
    });
    orgId = org.id;

    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, {
            ident: 'sensor-map-1',
            deviceTypeId: '09aeabe7-6e02-59be-afcd-a64eaef46441',
          }),
          name: 'Truck',
          plateNumber: 'SEN-1',
          organizationId: orgId,
        },
      })
    ).id;
  });

  afterAll(async () => {
    await clearMappings();
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  const clearMappings = () =>
    prisma.sensorMapping.deleteMany({
      where: {
        OR: [{ organizationId: orgId }, { organizationId: null, trackerType: { in: TOUCHED } }],
      },
    });

  beforeEach(async () => {
    await clearMappings();
    await prisma.sensor.deleteMany({ where: { vehicleId } });
    await invalidateMappings(app);
  });

  it('gives every fleet the system mapping for its tracker family', async () => {
    await prisma.sensorMapping.create({
      data: {
        organizationId: null,
        trackerType: 'teltonika',
        definitions: { pto: digital('io_239') },
      },
    });
    await invalidateMappings(app);

    expect((await resolveMappings(app)).get(vehicleId)).toEqual({ pto: resolvedDigital('io_239') });
  });

  it("overrides one sensor without restating the organisation's others", async () => {
    await prisma.sensorMapping.createMany({
      data: [
        {
          organizationId: null,
          trackerType: 'teltonika',
          definitions: { pto: digital('io_239'), doorFront: digital('din1') },
        },
        {
          organizationId: orgId,
          trackerType: 'teltonika',
          definitions: { pto: digital('io_240') },
        },
      ],
    });
    await invalidateMappings(app);

    const resolved = (await resolveMappings(app)).get(vehicleId);

    // The override replaces `pto` and leaves `doorFront` alone. Merging by
    // document rather than by name would have dropped the door entirely.
    expect(resolved).toEqual({
      pto: resolvedDigital('io_240'),
      doorFront: resolvedDigital('din1'),
    });
  });

  it('lets one vehicle disagree with its whole fleet', async () => {
    await prisma.sensorMapping.create({
      data: {
        organizationId: null,
        trackerType: 'teltonika',
        definitions: { pto: digital('io_239') },
      },
    });
    await prisma.sensor.create({
      data: {
        vehicleId,
        organizationId: orgId,
        type: 'digital_input',
        name: 'pto',
        parameter: 'io_999',
        config: { mode: 'digital' },
      },
    });
    await invalidateMappings(app);

    expect((await resolveMappings(app)).get(vehicleId)).toEqual({ pto: resolvedDigital('io_999') });
  });

  it('does not hand one tracker family the mapping of another', async () => {
    await prisma.sensorMapping.create({
      data: {
        organizationId: null,
        trackerType: 'queclink',
        definitions: { pto: digital('io_239') },
      },
    });
    await invalidateMappings(app);

    expect((await resolveMappings(app)).get(vehicleId)).toBeUndefined();
  });

  it('serves what was just saved rather than what the cache still holds', async () => {
    // The write path clears the cache. Without that an operator saves a
    // correction, watches the next message ignore it, and concludes the
    // mapping does not work.
    await resolveMappings(app);

    const response = await app.inject({
      method: 'PUT',
      url: '/v1/admin/sensor-mappings/teltonika',
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
      payload: { definitions: { pto: digital('io_241') } },
    });

    expect(response.statusCode).toBe(200);
    expect((await resolveMappings(app)).get(vehicleId)).toEqual({ pto: resolvedDigital('io_241') });
  });

  it('previews a mapping against a raw message before it is saved', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/admin/sensor-mappings/preview',
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
      payload: {
        definitions: {
          doorFront: { type: 'digital', sources: ['din'], bit: 2 },
          coolant: { type: 'measurement', sources: ['io_270'], scale: 0.1, offset: -40 },
        },
        rawData: { din: 32980, io_270: 500 },
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().data).toEqual([
      { name: 'doorFront', value: true },
      { name: 'coolant', value: 10 },
    ]);
  });
});
