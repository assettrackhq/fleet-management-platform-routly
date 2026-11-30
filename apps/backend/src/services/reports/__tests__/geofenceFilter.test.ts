import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { generateEventsReport } from '../events.js';
import type { ReportConfig } from '../types.js';

/**
 * "What happened at the customer site" and "what happened anywhere else" have
 * to be complementary: run both over the same window and every event must
 * appear in exactly one of them, or an operator reconciling two reports finds
 * events that exist in neither.
 */

const AT_DEPOT = { lat: 59.33, lon: 18.06 };
const ELSEWHERE = { lat: -33.86, lon: 151.2 };

const DEPOT = {
  id: 'gf-depot',
  type: 'CIRCLE',
  geometry: null,
  centerLat: AT_DEPOT.lat,
  centerLon: AT_DEPOT.lon,
  radius: 300,
};

function event(id: string, at: { lat: number; lon: number } | null) {
  return {
    id,
    vehicleId: 'v1',
    type: 'STOP',
    timestamp: new Date('2026-08-26T10:00:00Z'),
    endTimestamp: null,
    lat: at?.lat ?? null,
    lon: at?.lon ?? null,
    data: {},
  };
}

const EVENTS = [event('inside', AT_DEPOT), event('outside', ELSEWHERE), event('nowhere', null)];

function makePrisma(geofences: unknown[]) {
  return {
    vehicle: {
      findMany: vi
        .fn()
        .mockResolvedValue([
          { id: 'v1', name: 'Truck', plateNumber: 'AB-1', driverAssignments: [] },
        ]),
    },
    event: {
      count: vi.fn().mockResolvedValue(EVENTS.length),
      findMany: vi.fn().mockResolvedValue(EVENTS),
    },
    activity: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
    geofence: { findMany: vi.fn().mockResolvedValue(geofences) },
  } as unknown as PrismaClient;
}

function config(overrides: Partial<ReportConfig> = {}): ReportConfig {
  return {
    reportType: 'EVENTS',
    rowGroupBy: 'DATE',
    eventTypes: [],
    columns: [],
    from: new Date('2026-08-26T00:00:00Z'),
    to: new Date('2026-08-26T23:59:59Z'),
    organizationId: 'org-1',
    ...overrides,
  };
}

describe('events report, geofence dimension', () => {
  it('returns everything when no geofence is named', async () => {
    const prisma = makePrisma([DEPOT]);

    const report = await generateEventsReport(prisma, config());

    expect(report.rows).toHaveLength(3);
    expect(prisma.geofence.findMany).not.toHaveBeenCalled();
  });

  it('keeps only what happened inside', async () => {
    const report = await generateEventsReport(
      makePrisma([DEPOT]),
      config({ geofenceIds: ['gf-depot'], geofenceMode: 'inside' })
    );

    expect(report.rows.map((r) => r.id)).toEqual(['inside']);
  });

  it('keeps everything that did not, positionless events included', async () => {
    const report = await generateEventsReport(
      makePrisma([DEPOT]),
      config({ geofenceIds: ['gf-depot'], geofenceMode: 'outside' })
    );

    // An event with no coordinates cannot be shown to be inside, so it is
    // outside — which is what keeps the two modes complementary.
    expect(report.rows.map((r) => r.id)).toEqual(['outside', 'nowhere']);
  });

  it('reports the database total separately from the filtered count', async () => {
    const report = await generateEventsReport(
      makePrisma([DEPOT]),
      config({ geofenceIds: ['gf-depot'], geofenceMode: 'inside' })
    );

    // totalCount is what matched before geometry; filteredCount is what the
    // zone kept. Presenting the slice as the total understated large fleets.
    expect(report.totalCount).toBe(3);
    expect(report.filteredCount).toBe(1);
  });

  it('still reports the filtered count when the zone keeps every row', async () => {
    const report = await generateEventsReport(
      makePrisma([]),
      config({ geofenceIds: ['gf-someone-elses'], geofenceMode: 'outside' })
    );

    // Nothing was dropped, but a filter ran: the reader is owed the number.
    expect(report.rows).toHaveLength(3);
    expect(report.filteredCount).toBe(3);
  });

  it('scopes the geofence lookup to the organisation', async () => {
    const prisma = makePrisma([DEPOT]);

    await generateEventsReport(prisma, config({ geofenceIds: ['gf-depot'] }));

    expect(vi.mocked(prisma.geofence.findMany).mock.calls[0][0]).toMatchObject({
      where: { organizationId: 'org-1' },
    });
  });

  it('returns nothing for an inside-filter naming a geofence of another tenant', async () => {
    // The org-scoped lookup finds none, and "inside no geofence at all" is empty
    // rather than unfiltered — the failure that would leak a whole org's events.
    const report = await generateEventsReport(
      makePrisma([]),
      config({ geofenceIds: ['gf-someone-elses'], geofenceMode: 'inside' })
    );

    expect(report.rows).toEqual([]);
  });
});
