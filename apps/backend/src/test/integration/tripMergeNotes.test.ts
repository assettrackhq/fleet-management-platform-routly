/**
 * Merging two trips in a recalculation moves the folded trip's record notes
 * onto the kept trip — including a deleted note, so its timeline keeps shape.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mergeInto } from '../../services/trip-detection/mergeTrip.js';
import { tripRows } from '../tripRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
let vehicleId: string;

const tripData = (start: string, end: string) => ({
  startTime: new Date(start),
  endTime: new Date(end),
  distance: 10,
  duration: 1800,
  maxSpeed: 60,
  avgSpeed: 40,
});

describeIntegration('mergeInto record notes', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const org = await prisma.organization.upsert({
      where: { slug: 'test-trip-merge-notes' },
      update: {},
      create: { name: 'Trip Merge Notes', slug: 'test-trip-merge-notes' },
    });
    orgId = org.id;
    const user = await prisma.user.upsert({
      where: { email: 'test-trip-merge-notes@integration.com' },
      update: { organizationId: orgId },
      create: {
        email: 'test-trip-merge-notes@integration.com',
        name: 'Ann',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    userId = user.id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Merge truck', plateNumber: 'MERGE-1', organizationId: orgId },
    });
    vehicleId = vehicle.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.recordNote.deleteMany({ where: { organizationId: orgId } });
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await tripRows(prisma).deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });

  it('moves the folded trip’s notes, deleted ones included, onto the kept trip', async () => {
    const kept = await tripRows(prisma).create({
      data: {
        organizationId: orgId,
        vehicleId,
        ...tripData('2026-10-06T09:00:00Z', '2026-10-06T10:00:00Z'),
      },
    });
    const folded = await tripRows(prisma).create({
      data: {
        organizationId: orgId,
        vehicleId,
        ...tripData('2026-10-06T08:00:00Z', '2026-10-06T08:30:00Z'),
      },
    });
    const note = (targetId: string, body: string, deletedAt: Date | null = null) =>
      prisma.recordNote.create({
        data: {
          organizationId: orgId,
          targetType: 'TRIP',
          targetId,
          authorId: userId,
          authorName: 'Ann',
          body,
          deletedAt,
        },
      });
    await note(kept.id, 'kept note');
    await note(folded.id, 'folded note');
    await note(folded.id, 'deleted folded note', new Date('2026-10-06T09:00:00Z'));

    const row = (id: string) => tripRows(prisma).findUniqueOrThrow({ where: { id } });
    const [keptRow, foldedRow] = await Promise.all([row(kept.id), row(folded.id)]);

    await prisma.$transaction((tx) =>
      mergeInto(
        tx,
        { organizationId: orgId, actorId: userId },
        { ...keptRow, recordNotes: 1 },
        { ...foldedRow, recordNotes: 2 }
      )
    );

    const moved = await prisma.recordNote.findMany({
      where: { targetId: kept.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(moved.map((n) => n.body).sort()).toEqual([
      'deleted folded note',
      'folded note',
      'kept note',
    ]);
    expect(moved.filter((n) => n.deletedAt !== null)).toHaveLength(1);
    expect(await prisma.recordNote.count({ where: { targetId: folded.id } })).toBe(0);
    expect(await tripRows(prisma).findUnique({ where: { id: folded.id } })).toBeNull();
  });
});
