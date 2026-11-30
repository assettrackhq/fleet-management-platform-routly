/**
 * The MAINTENANCE report against a real database: kilometres by day and days in the requester’s time zone.
 */

import { describe, expect, it } from 'vitest';
import { generate, maintenanceReportFixture } from './maintenanceReport.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Maintenance report', () => {
  maintenanceReportFixture('test-maintenance-report-days');

  it('counts the same kilometres by day as by vehicle', async () => {
    const [byDay, byVehicle] = await Promise.all([generate('DATE'), generate('VEHICLE')]);
    expect(byVehicle.totals.distanceKm).toBe(120);
    expect(byDay.totals.distanceKm).toBe(byVehicle.totals.distanceKm);
  });

  it("counts days in the requester's time zone", async () => {
    const body = await generate('DATE');
    const days = body.rows.filter((row) => row.date !== null).map((row) => row.date);
    expect(days).toContain('2026-09-11');
    expect(days).not.toContain('2026-09-10');
  });
});
