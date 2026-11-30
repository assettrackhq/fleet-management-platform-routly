import { describe, expect, it, vi } from 'vitest';
import { preferenceRows } from '../../../test/preferenceRows.js';
import { NotificationService } from '../NotificationService.js';

/**
 * Which events reach a person, and what they are told.
 *
 * The category map had drifted badly: it named five types the product has
 * never emitted, and left fuel out altogether — so a siphoned tank, which is
 * theft, produced nothing at all.
 */

type Row = Record<string, unknown>;

function fakePrisma(preferences: Row = {}) {
  const created: Row[] = [];
  const prisma = {
    vehicle: {
      findMany: vi
        .fn()
        .mockResolvedValue([
          { id: 'veh1', name: 'Truck 021', plateNumber: 'T021TZA', organizationId: 'org1' },
        ]),
    },
    user: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'user1',
          organizationId: 'org1',
          notificationPreferences: preferenceRows({
            notifyInAppSpeeding: true,
            notifyInAppHarsh: true,
            notifyInAppGeofence: true,
            notifyInAppFuel: true,
            ...(preferences as Record<string, boolean>),
          }),
        },
      ]),
    },
    notification: {
      createMany: vi.fn().mockImplementation(({ data }: { data: Row[] }) => {
        created.push(...data);
        return Promise.resolve({ count: data.length });
      }),
    },
  };
  return { prisma, created };
}

const event = (type: string, data: Record<string, unknown> = {}) => ({
  id: `evt-${type}`,
  vehicleId: 'veh1',
  type,
  timestamp: new Date('2026-08-13T10:00:00Z'),
  data,
});

async function notifyFor(events: ReturnType<typeof event>[], preferences: Row = {}) {
  const { prisma, created } = fakePrisma(preferences);
  const service = new NotificationService({ prisma: prisma as never });
  const count = await service.generateNotificationsForEvents(events);
  return { count, created };
}

describe('notification categories', () => {
  it('raises a critical notification when fuel is drained', async () => {
    // Previously silent: 'fuel' was not a category at all.
    const { created } = await notifyFor([event('FUEL_DRAIN', { volume: 42.5 })]);

    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ type: 'FUEL_DRAIN', severity: 'CRITICAL' });
    expect(created[0].title).toContain('Truck 021');
    expect(created[0].message).toContain('42.5 L');
  });

  it('warns on a low tank', async () => {
    const { created } = await notifyFor([event('LOW_FUEL', { value: 9, threshold: 15 })]);
    expect(created[0]).toMatchObject({ type: 'LOW_FUEL', severity: 'WARNING' });
    expect(created[0].message).toContain('9%');
  });

  it('honours the fuel preference being switched off', async () => {
    const { created } = await notifyFor([event('FUEL_DRAIN', { volume: 10 })], {
      notifyInAppFuel: false,
    });
    expect(created).toHaveLength(0);
  });

  it('still raises speeding and harsh driving', async () => {
    const { created } = await notifyFor([
      event('SPEEDING_START', { speed: 105, threshold: 90 }),
      event('HARSH_BRAKING', { gForce: 3.4 }),
    ]);
    expect(created.map((n) => n.type)).toEqual(['SPEEDING_START', 'HARSH_BRAKING']);
  });

  it('escalates a large speed excess to critical', async () => {
    const { created } = await notifyFor([event('SPEEDING_START', { excessSpeed: 40 })]);
    expect(created[0].severity).toBe('CRITICAL');
  });

  it('stays quiet about routine traffic', async () => {
    // Every trip and every geofence crossing would drown the real alerts.
    const { created } = await notifyFor([
      event('TRIP_START'),
      event('TRIP_END', { distance: 12 }),
      event('GEOFENCE_ENTER', { geofenceName: 'Depot' }),
      event('STOP', { durationSeconds: 120 }),
      event('ENGINE_HOURS', { durationSeconds: 3600 }),
    ]);
    expect(created).toHaveLength(0);
  });

  it('raises nothing for types the product never emits', async () => {
    // The map used to list these; nothing produces them.
    const { created } = await notifyFor([
      event('MAINTENANCE_DUE'),
      event('TAMPERING'),
      event('LOW_BATTERY'),
    ]);
    expect(created).toHaveLength(0);
  });
});
