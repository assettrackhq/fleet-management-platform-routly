/**
 * The current driver, from one source: the server-side driver filter and sort.
 */

import { describe, expect, it } from 'vitest';
import { cd, currentDriverFixture, listRows } from './currentDriver.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Current driver', () => {
  currentDriverFixture('test-current-driver-filters');

  it('filters by who is driving', async () => {
    const { keyVehicleId, manualVehicleId, thirdVehicleId, annaId, borisId, cezaryId } = cd;
    const anna = await listRows(`?driverId=${annaId}`);
    expect(anna.data.map((row) => row.id)).toEqual([keyVehicleId]);

    const boris = await listRows(`?driverId=${borisId}`);
    expect(boris.data.map((row) => row.id)).toEqual([manualVehicleId]);

    const cezary = await listRows(`?driverId=${cezaryId}`);
    expect(cezary.data.map((row) => row.id)).toEqual([thirdVehicleId]);
  });

  it('narrows by driver and search together rather than widening', async () => {
    const { keyVehicleId, annaId } = cd;
    // Both filters wrote `where.OR`, so the two were ORed into one
    // disjunction: asking for Anna's units and typing "Manual" returned the
    // manual van as well, which is neither of the two things asked for.
    const neither = await listRows(`?driverId=${annaId}&search=Manual`);
    expect(neither.data.map((row) => row.id)).toEqual([]);
    expect(neither.pagination.total).toBe(0);

    const both = await listRows(`?driverId=${annaId}&search=Key`);
    expect(both.data.map((row) => row.id)).toEqual([keyVehicleId]);
  });

  it('sorts by driver and by stint start across pages', async () => {
    const byDriver = await listRows('?sort=driver&dir=asc&limit=10');
    expect(byDriver.data.map((row) => row.name)).toEqual([
      'Key truck',
      'Manual van',
      'Third truck',
      'Lone trailer',
    ]);

    const byDriverDesc = await listRows('?sort=driver&dir=desc&limit=10');
    expect(byDriverDesc.data.map((row) => row.name)).toEqual([
      'Third truck',
      'Manual van',
      'Key truck',
      'Lone trailer',
    ]);

    const bySince = await listRows('?sort=driverSince&dir=asc&limit=2&page=1');
    expect(bySince.data.map((row) => row.name)).toEqual(['Key truck', 'Manual van']);
    const bySincePage2 = await listRows('?sort=driverSince&dir=asc&limit=2&page=2');
    expect(bySincePage2.data.map((row) => row.name)).toEqual(['Third truck', 'Lone trailer']);
    expect(bySincePage2.pagination.total).toBe(4);
  });
});
