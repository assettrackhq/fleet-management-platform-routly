/**
 * Driver assignment intervals against a real database.
 *
 * The rules that only SQL can answer: the exclusion constraints that keep a
 * vehicle to one driver and a driver to one vehicle at any moment, open or
 * closed, and the overlap query the history endpoint runs.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DriverAssignmentService } from '../../services/drivers/DriverAssignmentService.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let service: DriverAssignmentService;
let orgId: string;
let vehicleId: string;
let annaId: string;
let borisId: string;

const T = (iso: string) => new Date(iso);

describeIntegration('Driver assignment intervals', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    service = new DriverAssignmentService(prisma);

    const org = await prisma.organization.upsert({
      where: { slug: 'test-assignments' },
      update: {},
      create: { name: 'Assignments', slug: 'test-assignments' },
    });
    orgId = org.id;

    const vehicle = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'ASG-1', organizationId: orgId },
    });
    vehicleId = vehicle.id;

    const anna = await prisma.driver.create({
      data: { name: 'Anna', organizationId: orgId, driverKey: 'KEY-A' },
    });
    annaId = anna.id;
    const boris = await prisma.driver.create({
      data: { name: 'Boris', organizationId: orgId, driverKey: 'KEY-B' },
    });
    borisId = boris.id;
  });

  afterAll(async () => {
    await prisma.driverAssignment.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.driver.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  beforeEach(async () => {
    await prisma.driverAssignment.deleteMany({ where: { vehicleId } });
  });

  it('closes the previous interval when the driver changes', async () => {
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-26T06:00:00Z') });
    await service.apply({ vehicleId, driverId: borisId, at: T('2026-08-26T14:00:00Z') });

    const rows = await prisma.driverAssignment.findMany({
      where: { vehicleId },
      orderBy: { beganAt: 'asc' },
    });

    expect(rows).toHaveLength(2);
    expect(rows[0].endedAt?.toISOString()).toBe('2026-08-26T14:00:00.000Z');
    expect(rows[1].endedAt).toBeNull();
  });

  it('writes nothing when the same key is read again', async () => {
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-26T06:00:00Z') });
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-26T06:00:05Z') });

    expect(await prisma.driverAssignment.count({ where: { vehicleId } })).toBe(1);
  });

  it('closes the shift when a key resolves to nobody', async () => {
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-26T06:00:00Z') });
    await service.apply({ vehicleId, driverId: null, at: T('2026-08-26T15:00:00Z') });

    expect(await service.current(vehicleId)).toEqual([]);
  });

  it('lets a person override a device key, but not the other way round', async () => {
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-26T06:00:00Z') });
    await service.apply({
      vehicleId,
      driverId: borisId,
      at: T('2026-08-26T07:00:00Z'),
      source: 'MANUAL',
    });
    // The tracker is still reading Anna's fob; it must not undo the correction.
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-26T07:00:10Z') });

    expect((await service.current(vehicleId))[0]?.driverId).toBe(borisId);
  });

  it('refuses a second open assignment for one vehicle', async () => {
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-26T06:00:00Z') });

    await expect(
      prisma.driverAssignment.create({
        data: {
          organizationId: orgId,
          vehicleId,
          driverId: borisId,
          beganAt: T('2026-08-26T07:00:00Z'),
        },
      })
    ).rejects.toThrow();
  });

  it('refuses overlapping history for one vehicle, and for one driver on two vehicles', async () => {
    await prisma.driverAssignment.create({
      data: {
        organizationId: orgId,
        vehicleId,
        driverId: annaId,
        beganAt: T('2026-08-01T00:00:00Z'),
        endedAt: T('2026-08-10T00:00:00Z'),
      },
    });
    const overlap = (driverId: string, vehicle: string) =>
      prisma.driverAssignment.create({
        data: {
          organizationId: orgId,
          vehicleId: vehicle,
          driverId,
          beganAt: T('2026-08-05T00:00:00Z'),
          endedAt: T('2026-08-06T00:00:00Z'),
        },
      });
    // Another driver on the same vehicle in the same hours.
    await expect(overlap(borisId, vehicleId)).rejects.toThrow();

    const other = await prisma.vehicle.create({
      data: { name: 'Second', plateNumber: 'ASG 2', organizationId: orgId },
    });
    // The same driver on another vehicle in the same hours.
    await expect(overlap(annaId, other.id)).rejects.toThrow();
    // Back to back is fine: the range is half-open.
    await prisma.driverAssignment.create({
      data: {
        organizationId: orgId,
        vehicleId,
        driverId: borisId,
        beganAt: T('2026-08-10T00:00:00Z'),
        endedAt: T('2026-08-11T00:00:00Z'),
      },
    });
  });

  it('ignores a message older than the assignment in force', async () => {
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-26T10:00:00Z') });
    // A tracker catching up. Applying it would open Boris before Anna closed.
    await service.apply({ vehicleId, driverId: borisId, at: T('2026-08-26T09:00:00Z') });

    const rows = await prisma.driverAssignment.findMany({ where: { vehicleId } });
    expect(rows).toHaveLength(1);
    expect(rows[0].driverId).toBe(annaId);
  });

  it('returns an assignment that overlaps the window, not only one inside it', async () => {
    await service.apply({ vehicleId, driverId: annaId, at: T('2026-08-20T06:00:00Z') });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/driver-assignments?from=2026-08-26T00:00:00Z&to=2026-08-26T23:59:59Z',
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().data).toHaveLength(1);
  });
});
