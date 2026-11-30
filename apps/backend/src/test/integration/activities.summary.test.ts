import { expect, it } from 'vitest';
import { at, describeIntegration, useActivitiesFixture } from './activities.fixtures.js';

/**
 * Activity query integration tests: windows, pages and summaries.
 *
 * Whether the summary describes the same rows the list returns.
 */
describeIntegration('Activity queries', () => {
  const ctx = useActivitiesFixture('summary');
  const { get } = ctx;

  it('returns an interval that overlaps the window rather than only one inside it', async () => {
    // The trip began at 08:00 and ended at 09:00; a window starting at 08:30
    // contains neither endpoint but the trip was in force throughout.
    const body = await get('/v1/activities?from=2026-08-26T08:30:00Z&to=2026-08-26T08:45:00Z');

    expect(body.data.map((a: { type: string }) => a.type)).toContain('trip');
  });

  it('paginates without changing the total', async () => {
    const first = await get('/v1/activities?limit=2&page=1');
    const second = await get('/v1/activities?limit=2&page=2');

    expect(first.data).toHaveLength(2);
    expect(second.data).toHaveLength(2);
    expect(first.pagination.total).toBe(4);
    expect(second.pagination.total).toBe(4);
    expect(first.pagination.totalPages).toBe(2);
  });

  it('summarises every matching row, not the page', async () => {
    const body = await get('/v1/activities/summary?limit=1');

    expect(body.total).toBe(4);
    const trip = body.data.find((row: { type: string }) => row.type === 'trip');
    expect(trip.count).toBe(2);
    // One hour closed, one still running and therefore contributing nothing.
    expect(trip.totalSeconds).toBe(3600);
    expect(trip.open).toBe(1);
  });

  it('matches the old row-by-row reduction under every filter', async () => {
    // Odd lengths and a text-valued counter: the SQL has to round each closed
    // interval on its own and compare numbers with numbers, as the JS did.
    await ctx.prisma.activity.createMany({
      data: [
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.vanId,
          type: 'trip',
          begin: at('2026-08-26T10:00:00.000Z'),
          end: at('2026-08-26T10:00:01.500Z'),
          metrics: { distance: 'far', duration: 2 },
        },
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.vanId,
          type: 'idling',
          begin: at('2026-08-26T11:00:00.000Z'),
          end: at('2026-08-26T11:00:00.499Z'),
          metrics: { duration: 0 },
        },
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.truckId,
          type: 'idling',
          begin: at('2026-08-27T07:00:00.000Z'),
          end: null,
          metrics: {},
        },
      ],
    });

    const filters = [
      '',
      `?vehicleId=${ctx.vanId}`,
      `?groupId=${ctx.northId}`,
      '?types=trip,idling',
      '?severity=HIGH',
      '?active=true',
      '?active=false',
      `?geofenceId=${ctx.depotId}`,
      '?metric=distance:gte:5',
      '?metric=duration:gt:1,duration:lte:3600',
      '?from=2026-08-26T08:30:00Z&to=2026-08-26T10:30:00Z',
      '?from=2026-08-26T08:30:00Z&active=false',
      `?vehicleId=${ctx.truckId}&vehicleIds=${ctx.vanId}`,
    ];

    for (const filter of filters) {
      const sep = filter ? '&' : '?';
      const list = await get(`/v1/activities${filter}${sep}limit=500`);
      const byType = new Map<string, { count: number; totalSeconds: number; open: number }>();
      for (const row of list.data as { type: string; begin: string; end: string | null }[]) {
        const entry = byType.get(row.type) ?? { count: 0, totalSeconds: 0, open: 0 };
        entry.count += 1;
        if (row.end) {
          entry.totalSeconds += Math.round((Date.parse(row.end) - Date.parse(row.begin)) / 1000);
        } else {
          entry.open += 1;
        }
        byType.set(row.type, entry);
      }
      const expected = [...byType.entries()]
        .map(([type, entry]) => ({ type, ...entry }))
        .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

      const summary = await get(`/v1/activities/summary${filter}`);

      expect(summary.data, filter).toEqual(expected);
      expect(summary.total, filter).toBe(list.pagination.total);
    }
  });

  it('summarises the same rows the list returns', async () => {
    const list = await get(`/v1/activities?groupId=${ctx.northId}`);
    const summary = await get(`/v1/activities/summary?groupId=${ctx.northId}`);

    expect(summary.total).toBe(list.pagination.total);
  });

  it('returns one activity by id with its vehicle, and 404 for an unknown one', async () => {
    const list = await get('/v1/activities?types=speeding');
    const id = list.data[0].id;

    const body = await get(`/v1/activities/${id}`);
    expect(body.id).toBe(id);
    expect(body.type).toBe('speeding');
    expect(body.Vehicle.id).toBe(ctx.truckId);

    const missing = await ctx.app.inject({
      method: 'GET',
      url: '/v1/activities/f3c109c0-55f1-58ed-9b37-b65f0e121081',
      headers: ctx.headers(),
    });
    expect(missing.statusCode).toBe(404);
  });
});
