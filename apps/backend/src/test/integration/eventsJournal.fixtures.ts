/**
 * Shared seed for the fleet events journal tests: two organisations, a group
 * tree, vehicles, activities, events, alerts and a note. Each part file passes
 * its own slug so parallel workers never share or delete each other's rows.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect } from 'vitest';
import { seedJournalRows } from './eventsJournal.seed.js';

export interface JournalRow {
  activityId: string | null;
  id: string;
  source: string;
  type: string;
  vehicleId: string;
  active: boolean;
  durationS: number | null;
  Geofence: { name: string } | null;
  notesCount: number;
}

export interface JournalState {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  otherOrgId: string;
  northId: string;
  truckId: string;
  vanId: string;
  foreignId: string;
  depotId: string;
  ids: Record<string, string>;
}

export const journal = {} as JournalState;

export async function list(query = '', org = () => journal.orgId) {
  const response = await journal.app.inject({
    method: 'GET',
    url: `/v1/events/journal${query ? `?${query}` : ''}`,
    headers: { 'x-test-org-id': org(), 'x-test-role': 'ADMIN' },
  });
  expect(response.statusCode).toBe(200);
  return response.json() as { data: JournalRow[]; nextCursor: string | null };
}

export const idsOf = (rows: JournalRow[]) => rows.map((row) => row.id);

export function journalFixture(slug: string) {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    journal.app = await buildApp({ logger: false });
    await journal.app.ready();
    const prisma = journal.app.prisma;
    journal.prisma = prisma;

    const org = await prisma.organization.upsert({
      where: { slug },
      update: {},
      create: { name: 'Journal', slug },
    });
    const orgId = org.id;
    const other = await prisma.organization.upsert({
      where: { slug: `${slug}-other` },
      update: {},
      create: { name: 'Journal other', slug: `${slug}-other` },
    });
    const otherOrgId = other.id;

    const north = await prisma.group.create({ data: { name: 'North', organizationId: orgId } });
    const northId = north.id;
    // The truck sits one level down, so a parent filter has to reach through.
    const depotGroup = await prisma.group.create({
      data: { name: 'North depot', organizationId: orgId, parentId: north.id },
    });
    const vehicle = (name: string, organizationId: string, groupId?: string) =>
      prisma.vehicle
        .create({ data: { name, plateNumber: `J-${name}`, organizationId, groupId } })
        .then((row) => row.id);
    const truckId = await vehicle('Truck', orgId, depotGroup.id);
    const vanId = await vehicle('Van', orgId);
    const foreignId = await vehicle('Foreign', otherOrgId);

    const depotId = (
      await prisma.geofence.create({
        data: {
          name: 'Depot',
          organizationId: orgId,
          type: 'CIRCLE',
          centerLat: 59.33,
          centerLon: 18.06,
          radius: 300,
        },
      })
    ).id;

    const ids = await seedJournalRows(prisma, {
      orgId,
      otherOrgId,
      truckId,
      vanId,
      foreignId,
      depotId,
    });

    Object.assign(journal, {
      orgId,
      otherOrgId,
      northId,
      truckId,
      vanId,
      foreignId,
      depotId,
      ids,
    });
  });

  afterAll(async () => {
    const { prisma, orgId, otherOrgId } = journal;
    await prisma.recordNote.deleteMany({ where: { organizationId: orgId } });
    for (const organizationId of [orgId, otherOrgId]) {
      await prisma.alert.deleteMany({ where: { organizationId } });
      await prisma.event.deleteMany({ where: { Vehicle: { organizationId } } });
      await prisma.activity.deleteMany({ where: { Vehicle: { organizationId } } });
      await prisma.geofence.deleteMany({ where: { organizationId } });
      await prisma.vehicle.deleteMany({ where: { organizationId } });
      await prisma.group.deleteMany({ where: { organizationId } });
      await prisma.organization.delete({ where: { id: organizationId } });
    }
    await journal.app.close();
  });
}
