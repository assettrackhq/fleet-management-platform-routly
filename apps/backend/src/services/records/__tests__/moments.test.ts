import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { geofenceMoments } from '../moments.js';

const trip = {
  vehicleId: 'veh-1',
  startTime: new Date('2026-10-06T06:00:00Z'),
  endTime: new Date('2026-10-06T08:00:00Z'),
};

function fakePrisma(
  visits: Array<{ id: string; begin: Date; end: Date | null; partition: string }>
) {
  const activity = { findMany: vi.fn().mockResolvedValue(visits) };
  const geofence = {
    findMany: vi.fn().mockResolvedValue([
      { id: 'geo-depot', name: 'Depot' },
      { id: 'geo-yard', name: 'Yard' },
    ]),
  };
  return { prisma: { activity, geofence } as unknown as PrismaClient, activity, geofence };
}

describe('geofenceMoments', () => {
  it('keeps the entry and exit inside the trip window and drops a visit outside it', async () => {
    const { prisma, activity, geofence } = fakePrisma([
      {
        id: 'visit-in',
        begin: new Date('2026-10-06T06:30:00Z'),
        end: new Date('2026-10-06T07:15:00Z'),
        partition: 'geo-depot',
      },
      {
        id: 'visit-out',
        begin: new Date('2026-10-06T09:00:00Z'),
        end: new Date('2026-10-06T09:30:00Z'),
        partition: 'geo-yard',
      },
    ]);

    const moments = await geofenceMoments(prisma, 'org-1', trip);

    expect(moments).toEqual([
      expect.objectContaining({
        id: 'moment:geofence-enter:visit-in',
        kind: 'moment',
        at: '2026-10-06T06:30:00.000Z',
        moment: 'geofence-enter',
        geofenceName: 'Depot',
        summary: 'Entered Depot',
      }),
      expect.objectContaining({
        id: 'moment:geofence-exit:visit-in',
        at: '2026-10-06T07:15:00.000Z',
        moment: 'geofence-exit',
        geofenceName: 'Depot',
        summary: 'Left Depot',
      }),
    ]);
    expect(activity.findMany.mock.calls[0]?.[0].where).toMatchObject({
      vehicleId: 'veh-1',
      type: 'geofence-visit',
    });
    expect(geofence.findMany.mock.calls[0]?.[0].where.organizationId).toBe('org-1');
  });

  it('keeps only the end that falls inside when a visit straddles the trip', async () => {
    const { prisma } = fakePrisma([
      {
        id: 'visit-before',
        begin: new Date('2026-10-06T05:00:00Z'),
        end: new Date('2026-10-06T06:10:00Z'),
        partition: 'geo-depot',
      },
      {
        id: 'visit-open',
        begin: new Date('2026-10-06T07:50:00Z'),
        end: null,
        partition: 'geo-gone',
      },
    ]);

    const moments = await geofenceMoments(prisma, 'org-1', trip);

    expect(moments.map((moment) => moment.id)).toEqual([
      'moment:geofence-exit:visit-before',
      'moment:geofence-enter:visit-open',
    ]);
    expect(moments[1]).not.toHaveProperty('geofenceName');
    expect(moments[1]?.summary).toBe('Entered a geofence');
  });
});
