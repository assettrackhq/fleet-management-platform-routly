import { describe, expect, it, vi } from 'vitest';
import { runDueReports } from '../runner.js';

const runAt = new Date('2026-08-14T06:00:00Z');

function reportTemplate(overrides: Record<string, unknown> = {}) {
  return {
    id: 'rep_1',
    name: 'Fleet summary',
    description: null,
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE',
    config: {
      reportType: 'OBJECTS',
      rowGroupBy: 'VEHICLE',
      columns: ['vehicleName', 'tripCount'],
      eventTypes: [],
    },
    schedule: 'daily:06:00',
    recipients: ['ops@example.com'],
    lastRunAt: null,
    createdAt: new Date('2026-08-13T09:00:00Z'),
    organizationId: 'org_1',
    createdById: 'user_1',
    Organization: { timezone: 'UTC' },
    ...overrides,
  };
}

const ADMIN_OWNER = { role: 'ADMIN', organizationId: 'org_1', banned: false };

function prismaWith(
  reports: ReturnType<typeof reportTemplate>[],
  owner: object | null = ADMIN_OWNER
) {
  const updates: Array<{ where: { id: string }; data: Record<string, unknown> }> = [];
  return {
    updates,
    client: {
      user: { findUnique: vi.fn(async () => owner) },
      userPreferences: { findUnique: vi.fn(async () => null) },
      reportRun: {
        create: vi.fn(async () => ({ id: 'run_1' })),
        update: vi.fn(async () => ({})),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
      reportRunDelivery: { createMany: vi.fn(async () => ({ count: 1 })) },
      orgSetting: { findUnique: vi.fn(async () => null) },
      reportTemplate: {
        findMany: vi.fn(async () => reports),
        update: vi.fn(async (args: { where: { id: string }; data: Record<string, unknown> }) => {
          updates.push(args);
          return { ...reports[0], ...args.data };
        }),
      },
    },
  };
}

const openLock = { claim: vi.fn(async () => true) };
const heldLock = { claim: vi.fn(async () => false) };

vi.mock('../objects.js', () => ({
  generateObjectsReport: vi.fn(async () => ({
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE',
    config: {},
    rows: [{ label: 'Truck 021' }],
    totals: {},
    generatedAt: new Date(),
  })),
}));
vi.mock('../events.js', () => ({ generateEventsReport: vi.fn(async () => ({ rows: [] })) }));
const exportToCsv = vi.fn((_report: unknown, _options: unknown) => 'label\nTruck 021\n');
vi.mock('../../exporters.js', () => ({
  exportToCsv: (report: unknown, options: unknown) => exportToCsv(report, options),
}));

describe('running the due reports', () => {
  it('does nothing while another instance holds the lock', async () => {
    const { client } = prismaWith([reportTemplate()]);
    const summary = await runDueReports({
      prisma: client as never,
      transport: { send: vi.fn() },
      lock: heldLock,
      now: () => runAt,
    });

    expect(summary).toEqual({ considered: 0, ran: 0, sent: 0, failed: 0 });
    expect(client.reportTemplate.findMany).not.toHaveBeenCalled();
  });

  it('sends a due report and records the run', async () => {
    const send = vi.fn(async () => {});
    const { client, updates } = prismaWith([reportTemplate()]);

    const summary = await runDueReports({
      prisma: client as never,
      transport: { send },
      lock: openLock,
      now: () => runAt,
    });

    expect(summary).toMatchObject({ ran: 1, sent: 1, failed: 0 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(updates[0].data).toMatchObject({ lastStatus: 'sent', lastRunAt: runAt });
  });

  it('attaches the saved columns, as the interactive export does', async () => {
    const { client } = prismaWith([reportTemplate()]);

    await runDueReports({
      prisma: client as never,
      transport: { send: vi.fn(async () => {}) },
      lock: openLock,
      now: () => runAt,
    });

    expect(exportToCsv).toHaveBeenLastCalledWith(expect.anything(), {
      columns: ['vehicleName', 'tripCount'],
    });
  });

  it('does not run a report whose owner has left the organisation', async () => {
    const send = vi.fn(async () => {});
    const moved = { ...ADMIN_OWNER, organizationId: 'org_2' };

    for (const owner of [null, moved, { ...ADMIN_OWNER, banned: true }]) {
      const { client, updates } = prismaWith([reportTemplate()], owner);
      const summary = await runDueReports({
        prisma: client as never,
        transport: { send },
        lock: openLock,
        now: () => runAt,
      });

      expect(summary).toMatchObject({ ran: 1, sent: 0, failed: 0 });
      expect(updates[0].data).toMatchObject({ lastStatus: 'skipped', lastRunAt: runAt });
      expect(String(updates[0].data.lastError)).toContain('owner');
      expect(client.reportRun.updateMany).toHaveBeenCalledWith({
        where: { id: 'run_1', status: 'RUNNING' },
        data: { status: 'FAILED', finishedAt: expect.any(Date), error: updates[0].data.lastError },
      });
      expect(client.reportRunDelivery.createMany).not.toHaveBeenCalled();
    }
    expect(send).not.toHaveBeenCalled();
  });

  it('leaves a report that already ran for this occurrence alone', async () => {
    const send = vi.fn(async () => {});
    const { client } = prismaWith([
      reportTemplate({ lastRunAt: new Date('2026-08-14T06:01:00Z') }),
    ]);

    const summary = await runDueReports({
      prisma: client as never,
      transport: { send },
      lock: openLock,
      now: () => new Date('2026-08-14T09:00:00Z'),
    });

    expect(summary).toMatchObject({ considered: 1, ran: 0, sent: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it('records why nothing was sent when email is not configured', async () => {
    const { client, updates } = prismaWith([reportTemplate()]);

    await runDueReports({
      prisma: client as never,
      transport: null,
      lock: openLock,
      now: () => runAt,
    });

    expect(updates[0].data).toMatchObject({ lastStatus: 'skipped' });
    expect(String(updates[0].data.lastError)).toContain('SMTP_HOST');
  });

  it('records a failure rather than throwing out of the tick', async () => {
    const send = vi.fn(async () => {
      throw new Error('mailbox full');
    });
    const { client, updates } = prismaWith([reportTemplate()]);

    const summary = await runDueReports({
      prisma: client as never,
      transport: { send },
      lock: openLock,
      now: () => runAt,
    });

    expect(summary).toMatchObject({ ran: 1, sent: 0, failed: 1 });
    expect(updates[0].data).toMatchObject({ lastStatus: 'failed' });
    expect(String(updates[0].data.lastError)).toContain('mailbox full');
  });
});
