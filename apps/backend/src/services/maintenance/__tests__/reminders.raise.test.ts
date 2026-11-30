import { describe, expect, it } from 'vitest';
import { preferenceRows } from '../../../test/preferenceRows.js';
import { collectDueReminders } from '../reminders.js';
import { harness, KM, plan } from './reminders.fixtures.js';

describe('raising a reminder', () => {
  it('writes one when a plan first comes due', async () => {
    const { fastify, createMany } = harness([plan()], 9_600 * KM, {
      notifyInAppMaintenance: true,
      notifyEmailMaintenance: false,
    });

    const outcome = await collectDueReminders(fastify);

    expect(outcome.plans).toBe(1);
    expect(outcome.created).toBe(1);
    const [[{ data }]] = createMany.mock.calls as unknown as [
      [{ data: Array<Record<string, unknown>> }],
    ];
    expect(data[0].type).toBe('MAINTENANCE_DUE');
    expect(data[0].title).toBe('Oil change due soon — Truck 12');
    expect(data[0].message).toContain('400 km');
  });

  it('says nothing the next day, because nothing changed', async () => {
    const { fastify, createMany } = harness(
      [plan({ lastNotifiedStatus: 'DUE_SOON' })],
      9_600 * KM,
      {
        notifyInAppMaintenance: true,
      }
    );

    const outcome = await collectDueReminders(fastify);

    expect(outcome).toEqual({ created: 0, plans: 0, mail: [] });
    expect(createMany).not.toHaveBeenCalled();
  });

  it('speaks up again when due-soon becomes overdue', async () => {
    const { fastify, createMany } = harness(
      [plan({ lastNotifiedStatus: 'DUE_SOON' })],
      10_200 * KM,
      {
        notifyInAppMaintenance: true,
      }
    );

    const outcome = await collectDueReminders(fastify);

    expect(outcome.plans).toBe(1);
    const [[{ data }]] = createMany.mock.calls as unknown as [
      [{ data: Array<Record<string, unknown>> }],
    ];
    expect(data[0].type).toBe('MAINTENANCE_OVERDUE');
    expect(data[0].severity).toBe('WARNING');
    expect(data[0].message).toContain('200 km ago');
  });

  it('leaves a vehicle that is off the road alone', async () => {
    const parked = plan({
      Vehicle: { id: 'veh_1', name: 'Truck 12', plateNumber: 'WX 1234', archivedAt: new Date() },
    });
    const { fastify } = harness([parked], 12_000 * KM, { notifyInAppMaintenance: true });

    expect(await collectDueReminders(fastify)).toEqual({ created: 0, plans: 0, mail: [] });
  });
});

describe('who hears about it', () => {
  it('tells someone who has never touched their preferences', async () => {
    // No row means the defaults, and the default is to be told.
    const { fastify } = harness([plan()], 9_600 * KM, null);
    expect((await collectDueReminders(fastify)).created).toBe(1);
  });

  it('respects a person who switched it off', async () => {
    const { fastify } = harness([plan()], 9_600 * KM, { notifyInAppMaintenance: false });
    const outcome = await collectDueReminders(fastify);
    expect(outcome.created).toBe(0);
    // The plan still crossed, and is still marked — otherwise it would be
    // re-evaluated every hour for ever.
    expect(outcome.plans).toBe(1);
  });

  it('queues email only for someone who asked for it', async () => {
    const { fastify } = harness([plan()], 9_600 * KM, {
      notifyInAppMaintenance: true,
      notifyEmailMaintenance: true,
    });

    const outcome = await collectDueReminders(fastify);

    expect(outcome.mail).toHaveLength(1);
    expect(outcome.mail[0].email).toBe('fleet@example.com');
    expect(outcome.mail[0].category).toBe('maintenance');
  });
});

describe('who is allowed to hear it', () => {
  const driver = {
    id: 'usr_driver',
    role: 'USER',
    email: 'driver@example.com',
    organizationId: 'org_1',
    notificationPreferences: preferenceRows({
      notifyInAppMaintenance: true,
      notifyEmailMaintenance: true,
    }),
  };

  it('a USER without a grant hears nothing', async () => {
    const { fastify } = harness([plan()], 9_600 * KM, null, { users: [driver] });
    expect(await collectDueReminders(fastify)).toEqual({ created: 0, plans: 1, mail: [] });
  });

  it('a USER with a vehicle grant hears about that vehicle', async () => {
    const { fastify } = harness([plan()], 9_600 * KM, null, {
      users: [driver],
      vehicleGrants: [{ userId: 'usr_driver', vehicleId: 'veh_1' }],
    });
    const outcome = await collectDueReminders(fastify);
    expect(outcome.created).toBe(1);
    expect(outcome.mail).toHaveLength(1);
  });

  it('email is on when preferences were never set', async () => {
    const { fastify } = harness([plan()], 9_600 * KM, null, {
      users: [
        {
          id: 'usr_1',
          role: 'ADMIN',
          email: 'fleet@example.com',
          organizationId: 'org_1',
          notificationPreferences: [],
        },
      ],
    });
    const outcome = await collectDueReminders(fastify);
    expect(outcome.created).toBe(1);
    expect(outcome.mail).toHaveLength(1);
  });
});
