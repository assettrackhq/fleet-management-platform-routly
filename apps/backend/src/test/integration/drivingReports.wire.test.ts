import { expect, it } from 'vitest';
import { describeIntegration, T, useDrivingReportsFixture } from './drivingReports.fixtures.js';

/**
 * DRIVING_SCORE and VIOLATIONS reports converge with the analytics screen by
 * construction: the generators reuse its builders. These tests pin the wire
 * shapes and the file downloads; the arithmetic itself is covered where the
 * builders are tested.
 */
describeIntegration('Driving reports', () => {
  const ctx = useDrivingReportsFixture('wire');
  const { adminHeaders, userHeaders } = ctx;

  const period = { from: '2026-03-01T00:00:00.000Z', to: '2026-03-02T00:00:00.000Z' };

  it('generates a DRIVING_SCORE report with the screen figure', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/v1/reports/generate',
      headers: adminHeaders(),
      payload: {
        reportType: 'DRIVING_SCORE',
        rowGroupBy: 'DRIVER',
        eventTypes: [],
        columns: [],
        ...period,
      },
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.rows).toHaveLength(1);
    // D=100, cost=60 → 40, poor: the same arithmetic the summary answers.
    expect(body.rows[0]).toMatchObject({ name: 'Anna', score: 40, level: 'poor', violations: 1 });
    expect(body.totals.violations).toBe(1);
  });

  it('adds the Driving Score report’s score to an OBJECTS report (#369)', async () => {
    // OBJECTS rows come from events, grouped by the vehicle's current driver.
    await ctx.prisma.driverAssignment.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.vehicleId,
        driverId: ctx.driverId,
        beganAt: new Date(0),
      },
    });
    await ctx.prisma.event.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.vehicleId,
        type: 'TRIP_END',
        timestamp: T('2026-03-01T11:00:00Z'),
        data: { distance: 100 },
      },
    });
    const generate = async (reportType: string, columns: string[]) =>
      JSON.parse(
        (
          await ctx.app.inject({
            method: 'POST',
            url: '/v1/reports/generate',
            headers: adminHeaders(),
            payload: { reportType, rowGroupBy: 'DRIVER', eventTypes: [], columns, ...period },
          })
        ).body
      );

    const objects = await generate('OBJECTS', []);
    const scored = await generate('DRIVING_SCORE', []);
    expect(objects.rows).toHaveLength(1);
    expect(objects.rows[0].drivingScore).toBe(scored.rows[0].score);
    expect(objects.rows[0].drivingScore).toBe(40);
    expect(objects.totals.drivingScore).toBe(scored.totals.score);

    // Left out of the selected columns, it is not computed.
    const without = await generate('OBJECTS', ['totalDistance']);
    expect(without.rows[0].drivingScore).toBeNull();
  });

  it('generates a VIOLATIONS report', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/v1/reports/generate',
      headers: adminHeaders(),
      payload: {
        reportType: 'VIOLATIONS',
        rowGroupBy: 'DRIVER',
        eventTypes: [],
        columns: [],
        ...period,
      },
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.totalCount).toBe(1);
    expect(body.rows[0]).toMatchObject({ criterion: 'speeding', value: 25, severity: 'HIGH' });
  });

  it.each(['csv', 'xlsx', 'pdf'] as const)('exports DRIVING_SCORE as %s', async (format) => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/v1/reports/export',
      headers: adminHeaders(),
      payload: {
        reportType: 'DRIVING_SCORE',
        rowGroupBy: 'DRIVER',
        eventTypes: [],
        columns: [],
        format,
        ...period,
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-disposition']).toContain(`.${format}`);
    expect(response.body.length).toBeGreaterThan(0);
    if (format === 'csv') {
      expect(response.body).toContain('Anna');
    }
  });

  it('hands a grant-less user an empty report, never the org fleet', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/v1/reports/generate',
      headers: userHeaders(),
      payload: {
        reportType: 'DRIVING_SCORE',
        rowGroupBy: 'DRIVER',
        eventTypes: [],
        columns: [],
        ...period,
      },
    });
    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body).rows).toEqual([]);
  });
});
