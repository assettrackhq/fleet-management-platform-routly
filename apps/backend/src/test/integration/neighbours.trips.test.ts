/**
 * Record neighbours: previous/next on the trip logbook, under filters, sorts and another organisation.
 */

import { describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import { listIds, listPage, nb, neighbours, neighboursFixture } from './neighbours.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Record neighbours', () => {
  neighboursFixture('test-neighbours-trips');

  it('places a trip in the default order, newest first', async () => {
    const { tripIds } = nb;
    expect(await neighbours(`/v1/trips/${tripIds[1]}/neighbours`)).toEqual({
      previousId: tripIds[0],
      nextId: tripIds[2],
      position: 2,
      total: 4,
    });
    const first = await neighbours(`/v1/trips/${tripIds[0]}/neighbours`);
    expect(first.previousId).toBeNull();
    expect(first.position).toBe(1);
  });

  it('walks the list order, page after page, under the same filters and sort', async () => {
    const first = await listPage('/v1/trips?sort=distance&dir=asc&limit=2');
    const order = [...first.ids];
    order.push(
      ...(await listIds(`/v1/trips?sort=distance&dir=asc&limit=2&cursor=${first.nextCursor}`))
    );
    expect(order).toHaveLength(4);
    for (const [index, id] of order.entries()) {
      const answer = await neighbours(`/v1/trips/${id}/neighbours?sort=distance&dir=asc`);
      expect(answer).toEqual({
        previousId: order[index - 1] ?? null,
        nextId: order[index + 1] ?? null,
        position: index + 1,
        total: 4,
      });
    }
  });

  it('narrows to the filters, and places a trip they leave out nowhere', async () => {
    const { alphaId, bravoId } = nb;
    const alphaTrips = await listIds(`/v1/trips?vehicleIds=${alphaId}`);
    expect(alphaTrips).toHaveLength(2);
    expect(await neighbours(`/v1/trips/${alphaTrips[0]}/neighbours?vehicleIds=${alphaId}`)).toEqual(
      { previousId: null, nextId: alphaTrips[1], position: 1, total: 2 }
    );

    const bravoTrip = (await listIds(`/v1/trips?vehicleIds=${bravoId}`))[0];
    expect(await neighbours(`/v1/trips/${bravoTrip}/neighbours?vehicleIds=${alphaId}`)).toEqual({
      previousId: null,
      nextId: null,
      position: null,
      total: 2,
    });
  });

  it("never reaches another organisation's trips", async () => {
    const { prisma, foreignVehicleId } = nb;
    const foreign = await tripRows(prisma).findFirstOrThrow({
      where: { vehicleId: foreignVehicleId },
    });
    const answer = await neighbours(`/v1/trips/${foreign.id}/neighbours`);
    expect(answer.position).toBeNull();
    expect(answer.total).toBe(4);
  });
});
