import { expect, it } from 'vitest';
import { describeIntegration, useDrivingOrg } from './driving.fixtures.js';

const _T = (iso: string) => new Date(iso);

describeIntegration('Driving Score analytics', () => {
  const ctx = useDrivingOrg('violations');
  const { adminHeaders, get } = ctx;
  const period = 'from=2026-03-01&to=2026-03-02';

  it('pages the violation feed newest-first with an opaque cursor', async () => {
    const first = await get(`/v1/analytics/driving/violations?${period}&limit=2`, adminHeaders());
    expect(first.status).toBe(200);
    expect(first.body.rows.map((r: { criterion: { slug: string } }) => r.criterion.slug)).toEqual([
      'harsh-braking',
      'speeding',
    ]);
    expect(first.body.rows[0]).toMatchObject({ place: null, tier: 1, value: 1.2 });
    expect(first.body.page.nextCursor).toBeTruthy();

    const second = await get(
      `/v1/analytics/driving/violations?${period}&limit=2&cursor=${encodeURIComponent(first.body.page.nextCursor)}`,
      adminHeaders()
    );
    expect(second.body.rows.map((r: { criterion: { slug: string } }) => r.criterion.slug)).toEqual([
      'harsh-acceleration',
    ]);
    expect(second.body.page.nextCursor).toBeNull();
  });

  it('clusters map pins and still counts coordinate-less rows', async () => {
    const { status, body } = await get(
      `/v1/analytics/driving/violations/map?${period}`,
      adminHeaders()
    );
    expect(status).toBe(200);
    expect(body.total).toBe(3);
    expect(body.pins).toHaveLength(2);
  });

  it('keeps violations at or above minValue and carries interval ends', async () => {
    const { status, body } = await get(
      `/v1/analytics/driving/violations?${period}&minValue=10`,
      adminHeaders()
    );
    expect(status).toBe(200);
    expect(body.rows.map((r: { criterion: { slug: string } }) => r.criterion.slug)).toEqual([
      'speeding',
    ]);
    expect(body.filters.minValue).toBe(10);
    expect(body.rows[0].to).toEqual({ lat: 55.755, lon: 37.62 });
    // weight 3 over 20 km → cost 60 in the distance metric.
    expect(body.rows[0]).toMatchObject({ weight: 3, cost: 60, distanceKm: 20, durationSec: 300 });
  });

  it('names the trip each violation began in, and null outside any trip', async () => {
    const { body } = await get(`/v1/analytics/driving/violations?${period}`, adminHeaders());
    type Row = { id: string; activityId: string; tripId: string | null; dateTime: string };
    const rows = body.rows as Row[];

    for (const row of rows) expect(row.activityId).toBe(row.id);
    // The trip runs 10:00–11:00 on the first truck; the speeding at 10:30 is in it.
    const inTrip = rows.find((row) => row.dateTime === '2026-03-01T10:30:00.000Z');
    expect(inTrip?.tripId).toBe(ctx.tripId);
    const outside = rows.filter(
      (row) =>
        row.dateTime < '2026-03-01T10:00:00.000Z' || row.dateTime > '2026-03-01T11:00:00.000Z'
    );
    for (const row of outside) expect(row.tripId).toBeNull();
  });

  it('scores the trip from its own mileage and the violations in its window', async () => {
    const { status, body } = await get(`/v1/trips/${ctx.tripId}/driving-score`, adminHeaders());
    expect(status).toBe(200);
    // D=100, cost=60.3 → 40, poor; all three violations began in the window.
    expect(body).toMatchObject({ distanceKm: 100, violations: 3, score: 40, level: 'poor' });
    expect(Object.keys(body.criteria).sort()).toEqual([
      'harsh-acceleration',
      'harsh-braking',
      'speeding',
    ]);
  });

  it('scores a page of trips in bulk for the list column', async () => {
    const { status, body } = await get('/v1/trips?limit=25&withDrivingScore=true', adminHeaders());
    expect(status).toBe(200);
    const row = body.data.find((t: { id: string }) => t.id === ctx.tripId);
    expect(row.drivingScore).toMatchObject({ violations: 3, score: 40, level: 'poor' });
  });

  it('reads withDrivingScore=false as false, not as a non-empty string', async () => {
    const { status, body } = await get('/v1/trips?limit=25&withDrivingScore=false', adminHeaders());
    expect(status).toBe(200);
    expect(body.data[0]).not.toHaveProperty('drivingScore');
  });

  it('filters the feed by tier and severity in the query, before the page is cut', async () => {
    const byTier = await get(
      `/v1/analytics/driving/violations?${period}&tiers=1&limit=1`,
      adminHeaders()
    );
    expect(byTier.body.rows.map((r: { tier: number }) => r.tier)).toEqual([1]);
    expect(byTier.body.page.nextCursor).toBeNull();

    const bySeverity = await get(
      `/v1/analytics/driving/violations?${period}&severity=high`,
      adminHeaders()
    );
    expect(
      bySeverity.body.rows.map((r: { criterion: { slug: string } }) => r.criterion.slug)
    ).toEqual(['speeding']);
  });

  it('omits the column unless requested', async () => {
    const { status, body } = await get('/v1/trips?limit=25', adminHeaders());
    expect(status).toBe(200);
    expect(body.data[0]).not.toHaveProperty('drivingScore');
  });
});
