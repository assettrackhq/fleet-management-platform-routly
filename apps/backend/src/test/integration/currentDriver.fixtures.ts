/**
 * Shared setup for the current driver tests: three drivers, four vehicles and
 * the open assignments between them, seeded per part under the slug it passes
 * so parallel parts never share rows.
 */

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, expect } from 'vitest';
import { DriverAssignmentService } from '../../services/drivers/DriverAssignmentService.js';

interface CurrentDriverState {
  app: FastifyInstance;
  orgId: string;
  keyVehicleId: string;
  manualVehicleId: string;
  thirdVehicleId: string;
  driverlessVehicleId: string;
  annaId: string;
  borisId: string;
  cezaryId: string;
}

export const cd = {} as CurrentDriverState;

const T = (iso: string) => new Date(iso);

function headers() {
  return { 'x-test-org-id': cd.orgId, 'x-test-role': 'ADMIN' };
}

export async function liveRows() {
  const response = await cd.app.inject({
    method: 'GET',
    url: '/v1/fleet/live',
    headers: headers(),
  });
  expect(response.statusCode).toBe(200);
  return response.json().vehicles as Array<{
    id: string;
    currentDriver: { id: string; name: string; since: string | null; source: string } | null;
  }>;
}

export async function listRows(query = '') {
  const response = await cd.app.inject({
    method: 'GET',
    url: `/v1/vehicles${query}`,
    headers: headers(),
  });
  expect(response.statusCode).toBe(200);
  return response.json() as {
    data: Array<{
      id: string;
      name: string;
      currentDriver: { id: string; name: string; since: string | null; source: string } | null;
    }>;
    pagination: { total: number };
  };
}

export function currentDriverFixture(slug: string) {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    cd.app = app;
    await app.ready();
    const { prisma } = app;

    const org = await prisma.organization.upsert({
      where: { slug },
      update: {},
      create: { name: 'Current Driver', slug },
    });
    const orgId = org.id;
    cd.orgId = orgId;
    const [anna, boris, cezary] = await Promise.all(
      ['Anna', 'Boris', 'Cezary'].map((name) =>
        prisma.driver.create({ data: { name, organizationId: orgId } })
      )
    );
    cd.annaId = anna.id;
    cd.borisId = boris.id;
    cd.cezaryId = cezary.id;

    // Anna drives the key truck by key card, Boris the manual van and Cezary
    // the third truck by hand. The fourth has nobody at all.
    const [keyTruck, manualVan, thirdTruck, lone] = await Promise.all(
      ['Key truck', 'Manual van', 'Third truck', 'Lone trailer'].map((name, i) =>
        prisma.vehicle.create({
          data: { name, plateNumber: `CD-${i}`, organizationId: orgId },
        })
      )
    );
    cd.keyVehicleId = keyTruck.id;
    cd.manualVehicleId = manualVan.id;
    cd.thirdVehicleId = thirdTruck.id;
    cd.driverlessVehicleId = lone.id;

    const service = new DriverAssignmentService(prisma);
    await service.apply({
      vehicleId: cd.keyVehicleId,
      driverId: cd.annaId,
      at: T('2026-10-07T06:00:00Z'),
      source: 'DEVICE_KEY',
      driverKey: 'KEY-A',
    });
    await service.apply({
      vehicleId: cd.manualVehicleId,
      driverId: cd.borisId,
      at: T('2026-10-07T07:00:00Z'),
      source: 'MANUAL',
    });
    await service.apply({
      vehicleId: cd.thirdVehicleId,
      driverId: cd.cezaryId,
      at: T('2026-10-07T08:00:00Z'),
      source: 'MANUAL',
    });
  });

  afterAll(async () => {
    const { app, keyVehicleId, manualVehicleId, orgId } = cd;
    if (!app) return;
    const { prisma } = app;
    await prisma.driverAssignment.deleteMany({
      where: { vehicleId: { in: [keyVehicleId, manualVehicleId] } },
    });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.driver.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  beforeEach(async () => {
    // The list endpoint caches per query for seconds; a stale page would
    // assert the previous test's fleet.
    await cd.app.cache.invalidatePattern(`vehicles:list:${cd.orgId}:*`);
  });
}
