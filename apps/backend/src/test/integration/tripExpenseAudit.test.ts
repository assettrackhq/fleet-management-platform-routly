/**
 * Trip expense mutations against a real database: each one leaves exactly one
 * audit row filed against the trip, and that trip's timeline returns it.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
let tripId: string;

function headers() {
  return { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' };
}

async function waitForAudits(action: string, count = 1) {
  let rows: Awaited<ReturnType<PrismaClient['auditLog']['findMany']>> = [];
  for (let i = 0; i < 20 && rows.length < count; i++) {
    rows = await prisma.auditLog.findMany({
      where: { action, targetId: tripId, organizationId: orgId },
    });
    if (rows.length < count) await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return rows;
}

async function timelineChangeIds(): Promise<string[]> {
  const response = await app.inject({
    method: 'GET',
    url: `/v1/records/trip/${tripId}/timeline?kind=change`,
    headers: headers(),
  });
  expect(response.statusCode).toBe(200);
  return (response.json() as { data: { id: string }[] }).data.map((item) => item.id);
}

async function createExpense(): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: `/v1/trips/${tripId}/expenses`,
    headers: headers(),
    payload: { type: 'TOLL', amount: 25, currency: 'SEK' },
  });
  expect(response.statusCode).toBe(201);
  return (response.json() as { id: string }).id;
}

describeIntegration('Trip expense audit', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-expense-audit' },
      update: {},
      create: { name: 'Expense Audit', slug: 'test-expense-audit' },
    });
    orgId = org.id;
    const user = await prisma.user.create({
      data: { email: 'expense-audit@test.com', name: 'Erik', role: 'ADMIN', organizationId: orgId },
    });
    userId = user.id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Expense truck', plateNumber: 'EX-1', organizationId: orgId },
    });
    const trip = await tripRows(prisma).create({
      data: {
        organizationId: vehicle.organizationId,
        vehicleId: vehicle.id,
        startTime: new Date('2026-10-06T06:00:00Z'),
        endTime: new Date('2026-10-06T08:00:00Z'),
        distance: 120,
        duration: 7200,
        maxSpeed: 90,
        avgSpeed: 60,
      },
    });
    tripId = trip.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.tripExpense.deleteMany({ where: { activityId: tripId } });
    await tripRows(prisma).deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });

  beforeEach(async () => {
    if (!prisma) return;
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.tripExpense.deleteMany({ where: { activityId: tripId } });
  });

  it('audits a created expense against the trip', async () => {
    await createExpense();

    const rows = await waitForAudits('trip.expense.created');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actorId: userId,
      targetType: 'trip',
      targetName: 'TOLL 25 SEK',
    });
    expect(await timelineChangeIds()).toEqual([`change:${rows[0]?.id}`]);
  });

  it('audits an updated expense with the changed fields only', async () => {
    const expenseId = await createExpense();
    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/trips/${tripId}/expenses/${expenseId}`,
      headers: headers(),
      payload: { amount: 30, currency: 'SEK' },
    });
    expect(response.statusCode).toBe(200);

    const rows = await waitForAudits('trip.expense.updated');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.changes).toEqual({ before: { amount: 25 }, after: { amount: 30 } });
    expect(await timelineChangeIds()).toContain(`change:${rows[0]?.id}`);
  });

  it('audits a deleted expense against the trip', async () => {
    const expenseId = await createExpense();
    const response = await app.inject({
      method: 'DELETE',
      url: `/v1/trips/${tripId}/expenses/${expenseId}`,
      headers: headers(),
    });
    expect(response.statusCode).toBe(204);

    const rows = await waitForAudits('trip.expense.deleted');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ targetType: 'trip', targetId: tripId });
    expect(await timelineChangeIds()).toContain(`change:${rows[0]?.id}`);
  });
});
