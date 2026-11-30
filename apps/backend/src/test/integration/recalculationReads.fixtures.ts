/**
 * Shared setup for the recalculation read tests: an organisation, an admin, a
 * vehicle with an installed tracker and 721 telemetry rows two days ago. Each
 * part passes its own slug, so parts never share rows (the ident carries it too).
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll } from 'vitest';
import { installed } from '../deviceRows.js';
import { morning } from './tripRecalculation.fixtures.js';

const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
const BASE = new Date(
  Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) - 3 * DAY
);
export const at = (hours: number) => new Date(BASE.getTime() + hours * HOUR);

interface ReadsState {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  userId: string;
  vehicleId: string;
  ident: string;
}

export const reads = {} as ReadsState;

export function recalculationReadsFixture(slug: string) {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    reads.app = app;
    await app.ready();
    const { prisma } = app;
    reads.prisma = prisma;
    const ident = `recalc-reads-${slug}-${Date.now()}`;
    reads.ident = ident;
    const org = await prisma.organization.upsert({
      where: { slug },
      update: {},
      create: { name: 'Recalc Reads Org', slug },
    });
    const orgId = org.id;
    reads.orgId = orgId;
    const email = `${slug}@integration.com`;
    const user = await prisma.user.upsert({
      where: { email },
      update: { organizationId: orgId },
      create: { email, name: 'Ann', role: 'ADMIN', organizationId: orgId },
    });
    reads.userId = user.id;
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(orgId, { ident }),
        name: 'Van',
        plateNumber: 'READS-1',
        organizationId: orgId,
      },
    });
    reads.vehicleId = vehicle.id;
    // Two days ago, 08:00–10:00: 721 rows, all in one chunk of the period below.
    await app.telemetry.insertBatch(morning(ident, at(32)));
  });

  afterAll(async () => {
    const { app, prisma, orgId, vehicleId, ident } = reads;
    if (!prisma) return;
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.analysisProfile.deleteMany({ where: { vehicleId } });
    await prisma.event.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await prisma.telemetry.deleteMany({ where: { ident } });
    if (app) await app.close();
  });
}
