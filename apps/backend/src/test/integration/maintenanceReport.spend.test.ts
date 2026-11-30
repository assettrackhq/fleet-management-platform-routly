/**
 * The MAINTENANCE report against a real database: spend per currency and the driver filter.
 */

import { describe, expect, it } from 'vitest';
import { generate, maintenanceReportFixture, report } from './maintenanceReport.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Maintenance report', () => {
  maintenanceReportFixture('test-maintenance-report-spend');

  it('keeps spend per currency with a totals row for each', async () => {
    const { assigned } = report;
    const body = await generate('VEHICLE');
    const own = body.rows.filter((row) => row.id === assigned);
    expect(own.map((row) => row.currency).sort()).toEqual(['EUR', 'SEK']);
    const eur = own.find((row) => row.currency === 'EUR');
    expect(eur?.costTotal).toBe(0.3);
    expect(eur?.plans).toBe(1);
    expect(eur?.overdue).toBe(1);
    expect(own.find((row) => row.currency === 'SEK')?.plans).toBeNull();

    const totals = body.rows.filter((row) => row.id.startsWith('TOTAL:'));
    expect(totals.map((row) => [row.currency, row.costTotal])).toEqual([
      ['EUR', 40.3],
      ['SEK', 500],
    ]);
    // Neither the disabled plan nor the retired vehicle's is coming due.
    expect(body.totals).toMatchObject({ plans: 1, overdue: 1, records: 4 });
    expect(body.rows.some((row) => row.name === 'Retired')).toBe(false);
  });

  it("filters drivers by the vehicle's driver", async () => {
    const { driverId, assigned } = report;
    const body = await generate('VEHICLE', { driverIds: [driverId] });
    const groups = new Set(
      body.rows.filter((row) => !row.id.startsWith('TOTAL:')).map((r) => r.id)
    );
    expect([...groups]).toEqual([assigned]);
  });
});
