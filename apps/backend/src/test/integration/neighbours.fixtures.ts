/**
 * Shared setup for the record neighbours tests: two organisations, three
 * vehicles created out of name order, one foreign vehicle and five trips. Each
 * part passes its own slug, so parts never share rows.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect } from 'vitest';
import { tripRows } from '../tripRows.js';

interface NeighboursState {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  otherOrgId: string;
  alphaId: string;
  bravoId: string;
  charlieId: string;
  foreignVehicleId: string;
  /** Trip ids, newest first: the logbook's default order. */
  tripIds: string[];
}

export const nb = {} as NeighboursState;

const T = (iso: string) => new Date(iso);
const headers = () => ({ 'x-test-org-id': nb.orgId, 'x-test-role': 'ADMIN' });

interface Neighbours {
  previousId: string | null;
  nextId: string | null;
  position: number | null;
  total: number;
}

async function get<T>(path: string): Promise<T> {
  const response = await nb.app.inject({ method: 'GET', url: path, headers: headers() });
  expect(response.statusCode).toBe(200);
  return response.json() as T;
}

export const neighbours = (path: string) => get<Neighbours>(path);
export const listPage = async (path: string) => {
  const body = await get<{ data: Array<{ id: string }>; nextCursor: string | null }>(path);
  return { ids: body.data.map((row) => row.id), nextCursor: body.nextCursor };
};
export const listIds = async (path: string) => (await listPage(path)).ids;

export function neighboursFixture(slug: string) {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    nb.app = app;
    await app.ready();
    const { prisma } = app;
    nb.prisma = prisma;

    const org = await prisma.organization.upsert({
      where: { slug },
      update: {},
      create: { name: 'Neighbours', slug },
    });
    const orgId = org.id;
    nb.orgId = orgId;
    const other = await prisma.organization.upsert({
      where: { slug: `${slug}-other` },
      update: {},
      create: { name: 'Neighbours Other', slug: `${slug}-other` },
    });
    const otherOrgId = other.id;
    nb.otherOrgId = otherOrgId;

    const vehicle = (name: string, organizationId = orgId) =>
      prisma.vehicle.create({ data: { name, plateNumber: name, organizationId } });
    // Created out of name order, so an id or insertion order cannot pass for it.
    const charlieId = (await vehicle('Charlie')).id;
    const alphaId = (await vehicle('Alpha')).id;
    const bravoId = (await vehicle('Bravo')).id;
    const foreignVehicleId = (await vehicle('Alpha', otherOrgId)).id;
    Object.assign(nb, { alphaId, bravoId, charlieId, foreignVehicleId });

    const trip = (vehicleId: string, day: number, distance: number) => ({
      organizationId: vehicleId === foreignVehicleId ? otherOrgId : orgId,
      vehicleId,
      startTime: T(`2026-10-0${day}T06:00:00Z`),
      endTime: T(`2026-10-0${day}T07:00:00Z`),
      distance,
      duration: 3600,
      maxSpeed: 90,
      avgSpeed: 50,
    });
    await tripRows(prisma).createMany({
      data: [
        trip(alphaId, 1, 40),
        trip(bravoId, 2, 10),
        trip(alphaId, 3, 30),
        trip(charlieId, 4, 20),
        trip(foreignVehicleId, 5, 50),
      ],
    });
    const rows = await tripRows(prisma).findMany({
      where: { vehicleId: { in: [alphaId, bravoId, charlieId] } },
      select: { id: true },
      orderBy: { startTime: 'desc' },
    });
    nb.tripIds = rows.map((row) => row.id);
  });

  afterAll(async () => {
    const { app, prisma, orgId, otherOrgId, alphaId, bravoId, charlieId, foreignVehicleId } = nb;
    if (!prisma) return;
    const vehicleIds = [alphaId, bravoId, charlieId, foreignVehicleId];
    await tripRows(prisma).deleteMany({ where: { vehicleId: { in: vehicleIds } } });
    await prisma.vehicle.deleteMany({ where: { id: { in: vehicleIds } } });
    await prisma.organization.deleteMany({ where: { id: { in: [orgId, otherOrgId] } } });
    if (app) await app.close();
  });
}
