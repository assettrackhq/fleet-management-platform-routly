import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ReportMail } from '../../services/reports/delivery.js';
import { runDueReports } from '../../services/reports/runner.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let otherOrgId: string;
let adminId: string;
let userId: string;
let granted: string;
let hidden: string;

const DAY = 86_400_000;

/**
 * A scheduled report runs as its owner: a grant-restricted user who schedules
 * a report over "everything" receives only the vehicles they were granted, and
 * a report whose owner has left is not run at all.
 */
describeIntegration('Scheduled reports and the owner’s grants', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const [org, otherOrg] = await Promise.all([
      prisma.organization.upsert({
        where: { slug: 'test-scheduled-scope' },
        update: {},
        create: { name: 'Scheduled Scope', slug: 'test-scheduled-scope' },
      }),
      prisma.organization.upsert({
        where: { slug: 'test-scheduled-scope-other' },
        update: {},
        create: { name: 'Elsewhere', slug: 'test-scheduled-scope-other' },
      }),
    ]);
    orgId = org.id;
    otherOrgId = otherOrg.id;

    const [admin, user] = await Promise.all([
      prisma.user.create({
        data: {
          email: 'sched-admin@integration.com',
          name: 'Admin',
          role: 'ADMIN',
          organizationId: orgId,
        },
      }),
      prisma.user.create({
        data: {
          email: 'sched-user@integration.com',
          name: 'User',
          role: 'USER',
          organizationId: orgId,
        },
      }),
    ]);
    adminId = admin.id;
    userId = user.id;

    const [mine, theirs] = await Promise.all([
      prisma.vehicle.create({
        data: { name: 'Granted', plateNumber: 'SCH-GRANTED', organizationId: orgId },
      }),
      prisma.vehicle.create({
        data: { name: 'Hidden', plateNumber: 'SCH-HIDDEN', organizationId: orgId },
      }),
    ]);
    granted = mine.id;
    hidden = theirs.id;
    await prisma.userVehicleGrant.create({
      data: { userId, vehicleId: granted, organizationId: orgId },
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.reportTemplate.deleteMany({ where: { organizationId: orgId } });
    await prisma.userVehicleGrant.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { id: { in: [adminId, userId] } } });
    await prisma.organization.deleteMany({ where: { id: { in: [orgId, otherOrgId] } } });
    if (app) await app.close();
  });

  /** Save a daily CSV for `owner` and run the scheduler as if two days had passed. */
  async function runScheduled(owner: string, scope: Record<string, unknown> = {}) {
    await prisma.reportTemplate.deleteMany({ where: { organizationId: orgId } });
    const saved = await prisma.reportTemplate.create({
      data: {
        name: 'Fleet maintenance',
        reportType: 'MAINTENANCE',
        rowGroupBy: 'VEHICLE',
        config: {
          reportType: 'MAINTENANCE',
          rowGroupBy: 'VEHICLE',
          eventTypes: [],
          columns: ['vehicleName', 'plateNumber'],
          format: 'csv',
          ...scope,
        },
        schedule: 'daily:06:00',
        recipients: ['ops@example.com'],
        createdById: owner,
        organizationId: orgId,
      },
    });

    const mails: ReportMail[] = [];
    await runDueReports({
      prisma,
      transport: { send: async (mail) => void mails.push(mail) },
      lock: { claim: async () => true },
      now: () => new Date(Date.now() + 2 * DAY),
    });
    const after = await prisma.reportTemplate.findUniqueOrThrow({ where: { id: saved.id } });
    const csv = mails[0] ? String(mails[0].attachments[0].content) : '';
    return { csv, after };
  }

  it('sends a restricted owner only the vehicles granted to them', async () => {
    const { csv, after } = await runScheduled(userId);

    expect(after.lastStatus).toBe('sent');
    expect(csv).toContain('SCH-GRANTED');
    expect(csv).not.toContain('SCH-HIDDEN');
  });

  it('drops a saved vehicle the owner can no longer see, rather than opening up', async () => {
    const { csv } = await runScheduled(userId, { vehicleIds: [hidden] });

    expect(csv).not.toContain('SCH-HIDDEN');
    expect(csv).not.toContain('SCH-GRANTED');
  });

  it('still sends an administrator the whole organisation', async () => {
    const { csv } = await runScheduled(adminId);

    expect(csv).toContain('SCH-GRANTED');
    expect(csv).toContain('SCH-HIDDEN');
  });

  it('does not run a report whose owner moved to another organisation', async () => {
    // A grant belongs to the organisation of both its user and its vehicle, so a
    // user cannot change organisation while holding one.
    await prisma.userVehicleGrant.deleteMany({ where: { userId } });
    await prisma.user.update({ where: { id: userId }, data: { organizationId: otherOrgId } });
    try {
      const { csv, after } = await runScheduled(userId);

      expect(csv).toBe('');
      expect(after.lastStatus).toBe('skipped');
      expect(after.lastError).toContain('owner');
    } finally {
      await prisma.user.update({ where: { id: userId }, data: { organizationId: orgId } });
      await prisma.userVehicleGrant.create({
        data: { userId, vehicleId: granted, organizationId: orgId },
      });
    }
  });

  it('refuses to save a config the generate route would refuse', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/reports/templates',
      headers: { 'x-test-org-id': orgId, 'x-test-user-id': adminId, 'x-test-role': 'ADMIN' },
      payload: {
        name: 'Broken',
        reportType: 'OBJECTS',
        rowGroupBy: 'VEHICLE',
        config: { reportType: 'OBJECTS', rowGroupBy: 'BY_MOON_PHASE' },
      },
    });

    expect(response.statusCode).toBe(400);
  });
});
