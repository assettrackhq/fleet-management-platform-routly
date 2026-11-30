import { afterEach, describe, expect, it, vi } from 'vitest';
import { AlertPipeline } from '../../alerts/AlertPipeline.js';
import { collectDueReminders } from '../reminders.js';
import { harness, KM, plan } from './reminders.fixtures.js';

describe('a plan written before the vehicle reported', () => {
  it('takes its origin from the first reading instead of being 80,000 km overdue', async () => {
    const { fastify, createMany, queryRaw } = harness(
      [plan({ lastServiceMeters: null })],
      90_000 * KM,
      null
    );

    expect(await collectDueReminders(fastify)).toEqual({ created: 0, plans: 0, mail: [] });
    expect(createMany).not.toHaveBeenCalled();
    // Once, and only where it is still empty: a completion racing this keeps
    // the reading off its invoice.
    expect(queryRaw).toHaveBeenCalledTimes(1);
    const [statement] = queryRaw.mock.calls[0] as unknown as [{ sql: string; values: unknown[] }];
    expect(statement.sql).toContain('"last_service_meters" IS NULL');
    expect(statement.values).toEqual([['plan_1'], [90_000 * KM]]);
  });

  it('waits, without a vote, while the vehicle has no reading at all', async () => {
    const { fastify, queryRaw } = harness([plan({ lastServiceMeters: null })], 0, null, {
      noReading: true,
    });
    expect((await collectDueReminders(fastify)).plans).toBe(0);
    expect(queryRaw).not.toHaveBeenCalled();
  });
});

describe('what a crossing carries', () => {
  it('names the plan and the leg in the data, keyed by plan, interval and status', async () => {
    const { fastify, createMany } = harness([plan()], 10_200 * KM, null);
    await collectDueReminders(fastify);

    const [[{ data }]] = createMany.mock.calls as unknown as [
      [{ data: Array<Record<string, unknown>> }],
    ];
    expect(data[0].eventId).toBe('plan_1:2026-01-01T00:00:00.000Z:OVERDUE');
    expect(data[0].data).toMatchObject({
      planId: 'plan_1',
      planName: 'Oil change',
      status: 'OVERDUE',
      leg: 'DISTANCE',
      remaining: -200,
      unit: 'km',
      amount: '200 km',
    });
  });
});

describe('when the alert pipeline fails', () => {
  afterEach(() => vi.restoreAllMocks());

  it('leaves the plan unmarked so the next run retries the alert rules', async () => {
    vi.spyOn(AlertPipeline.prototype, 'process').mockRejectedValueOnce(new Error('down'));
    const { fastify, createMany, update } = harness([plan()], 10_200 * KM, null);

    const outcome = await collectDueReminders(fastify);

    // The people were still told; the plan was not marked as said.
    expect(createMany).toHaveBeenCalledTimes(1);
    expect(outcome.mail).toHaveLength(1);
    expect(update).not.toHaveBeenCalled();
  });

  it('does not tell the people twice on the retry', async () => {
    const process = vi.spyOn(AlertPipeline.prototype, 'process');
    const { fastify, createMany, updateMany } = harness([plan()], 10_200 * KM, null, {
      told: ['plan_1:2026-01-01T00:00:00.000Z:OVERDUE'],
    });

    const outcome = await collectDueReminders(fastify);

    expect(createMany).not.toHaveBeenCalled();
    expect(outcome.mail).toHaveLength(0);
    expect(process).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ['plan_1'] } } })
    );
  });
});

describe('RBAC_UNGRANTED_USER_ACCESS=organization', () => {
  const driver = {
    id: 'usr_driver',
    role: 'USER',
    email: 'driver@example.com',
    organizationId: 'org_1',
    notificationPreferences: [],
  };

  afterEach(() => vi.unstubAllEnvs());

  it('tells a USER with no grant at all, as the screen shows them the vehicle', async () => {
    vi.stubEnv('RBAC_UNGRANTED_USER_ACCESS', 'organization');
    const { fastify } = harness([plan()], 9_600 * KM, null, { users: [driver] });
    expect((await collectDueReminders(fastify)).created).toBe(1);
  });

  it('still keeps a USER with a grant elsewhere to what they were granted', async () => {
    vi.stubEnv('RBAC_UNGRANTED_USER_ACCESS', 'organization');
    const { fastify } = harness([plan()], 9_600 * KM, null, {
      users: [driver],
      groupGrants: [{ userId: 'usr_driver', groupId: 'grp_other' }],
    });
    expect((await collectDueReminders(fastify)).created).toBe(0);
  });
});
