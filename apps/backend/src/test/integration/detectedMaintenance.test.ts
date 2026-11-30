/**
 * A Maintenance-domain event type writes a detected maintenance record (#116),
 * once per event, only for vehicles of its own organisation, and a person
 * completes it.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { recordDetectedMaintenance } from '../../services/maintenance/detected.js';

Object.assign(process.env, { SKIP_AUTH: 'true', NODE_ENV: 'test' });

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUGS = ['itest-116m-a', 'itest-116m-b'];
const TYPE = 'itest-116m-check-engine';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgA: string;
let orgB: string;
let typeId: string;
let vehicleA: string;
let vehicleB: string;
let adminId: string;

const as = (organizationId: string) => ({
  'x-test-org-id': organizationId,
  'x-test-user-id': adminId,
  'x-test-role': 'ADMIN',
});
const event = (id: string, vehicleId: string, eventTypeId = typeId) => ({
  id,
  vehicleId,
  timestamp: new Date('2026-10-20T08:00:00Z'),
  data: { eventTypeId },
});

describeIntegration('Detected maintenance', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await prisma.organization.deleteMany({ where: { slug: { in: SLUGS } } });
    orgA = (await prisma.organization.create({ data: { name: 'A', slug: SLUGS[0] } })).id;
    orgB = (await prisma.organization.create({ data: { name: 'B', slug: SLUGS[1] } })).id;
    vehicleA = (
      await prisma.vehicle.create({
        data: { name: 'Van', plateNumber: 'M116-A', organizationId: orgA },
      })
    ).id;
    vehicleB = (
      await prisma.vehicle.create({
        data: { name: 'Van', plateNumber: 'M116-B', organizationId: orgB },
      })
    ).id;
    adminId = (
      await prisma.user.upsert({
        where: { email: 'detected-maintenance@integration.com' },
        update: { organizationId: orgA, role: 'ADMIN' },
        create: {
          email: 'detected-maintenance@integration.com',
          name: 'Admin',
          role: 'ADMIN',
          organizationId: orgA,
        },
      })
    ).id;
    typeId = (
      await prisma.eventTypeConfig.create({
        data: {
          name: 'Check engine',
          slug: TYPE,
          domain: 'MAINTENANCE',
          organizationId: orgA,
          triggerType: 'THRESHOLD',
          triggerConfig: { field: 'itest.mil', operator: 'eq', value: 1 },
          severity: 'MEDIUM',
        },
      })
    ).id;
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.eventTypeConfig.deleteMany({ where: { slug: TYPE } });
      await prisma.user.deleteMany({ where: { id: adminId } });
      await prisma.organization.deleteMany({ where: { slug: { in: SLUGS } } });
    }
    if (app) await app.close();
  });

  it('writes one detected record per event, even when the event arrives twice', async () => {
    expect(
      await recordDetectedMaintenance(prisma, [
        event('0195f5a0-1160-7000-8000-000000000001', vehicleA),
      ])
    ).toBe(1);
    expect(
      await recordDetectedMaintenance(prisma, [
        event('0195f5a0-1160-7000-8000-000000000001', vehicleA),
      ])
    ).toBe(0);

    const rows = await prisma.maintenanceRecord.findMany({ where: { vehicleId: vehicleA } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: 'Check engine',
      status: 'DETECTED',
      organizationId: orgA,
      performedAt: new Date('2026-10-20T08:00:00Z'),
    });
  });

  it('ignores an event of a type of another organisation and one of another domain', async () => {
    expect(
      await recordDetectedMaintenance(prisma, [
        event('0195f5a0-1160-7000-8000-000000000002', vehicleB),
      ])
    ).toBe(0);
    const parked = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { slug: 'parked' } });
    expect(
      await recordDetectedMaintenance(prisma, [
        event('0195f5a0-1160-7000-8000-000000000003', vehicleA, parked.id),
      ])
    ).toBe(0);
  });

  it('lets a person complete it, and not reopen it', async () => {
    const record = await prisma.maintenanceRecord.findFirstOrThrow({
      where: { vehicleId: vehicleA },
    });
    const done = await app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/records/${record.id}`,
      headers: as(orgA),
      payload: { status: 'COMPLETED', notes: 'Cleared the sensor' },
    });
    expect(done.statusCode, done.body).toBe(200);
    expect(done.json().status).toBe('COMPLETED');

    const reopen = await app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/records/${record.id}`,
      headers: as(orgA),
      payload: { status: 'DETECTED' },
    });
    expect(reopen.statusCode).toBe(400);
  });
});
