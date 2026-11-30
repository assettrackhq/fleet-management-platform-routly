import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node.js';

/**
 * Every report type answers in the rows its preview reads — the backend's
 * `toApiReport` shape — not in OBJECTS metrics.
 */

const DAY = 86_400_000;

async function generate(body: Record<string, unknown>) {
  const response = await fetch('http://demo.test/api/v1/reports/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: new Date(Date.now() - 14 * DAY).toISOString(),
      to: new Date().toISOString(),
      ...body,
    }),
  });
  return (await response.json()) as {
    reportType: string;
    rows: Array<Record<string, unknown>>;
    totals?: Record<string, unknown>;
    totalCount?: number;
    filteredCount?: number;
  };
}

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('report generate mock', () => {
  it('scores DRIVING_SCORE rows per driver, with figures-only totals', async () => {
    const report = await generate({ reportType: 'DRIVING_SCORE', rowGroupBy: 'DRIVER' });
    expect(report.rows.length).toBeGreaterThan(0);
    expect(report.rows[0]).toEqual(
      expect.objectContaining({ trips: expect.any(Number), distanceKm: expect.any(Number) })
    );
    expect(report.rows[0]).toHaveProperty('score');
    expect(report.rows[0]).toHaveProperty('driverName');
    expect(report.rows[0]).not.toHaveProperty('tripCount');
    expect(report.totals).not.toHaveProperty('level');
  });

  it('folds DRIVING_SCORE vehicles into their groups', async () => {
    const report = await generate({ reportType: 'DRIVING_SCORE', rowGroupBy: 'VEHICLE_GROUP' });
    expect(report.rows.length).toBeGreaterThan(0);
    expect(report.rows[0]).toHaveProperty('groupName');
  });

  it('lists VIOLATIONS one per incident, honouring the severity filter', async () => {
    const report = await generate({ reportType: 'VIOLATIONS', severities: ['HIGH'] });
    expect(report.rows.length).toBeGreaterThan(0);
    for (const row of report.rows) {
      expect(row.severity).toBe('HIGH');
      expect(row).toEqual(
        expect.objectContaining({
          criterionName: expect.any(String),
          timestamp: expect.any(String),
        })
      );
    }
    expect(report.totalCount).toBe(report.rows.length);
  });

  it('lists EVENTS of the asked types, newest first', async () => {
    const report = await generate({ reportType: 'EVENTS', eventTypes: ['TRIP_END'] });
    expect(report.rows.length).toBeGreaterThan(0);
    const stamps = report.rows.map((row) => String(row.timestamp));
    expect(stamps).toEqual([...stamps].sort().reverse());
    for (const row of report.rows) expect(row.eventType).toBe('TRIP_END');
  });

  it('counts what a geofence filter kept beside the match count', async () => {
    const report = await generate({
      reportType: 'EVENTS',
      geofenceIds: ['geo_missing'],
      geofenceMode: 'inside',
    });
    expect(report.rows).toHaveLength(0);
    expect(report.filteredCount).toBe(0);
    expect(report.totalCount).toBeGreaterThan(0);
  });
});
