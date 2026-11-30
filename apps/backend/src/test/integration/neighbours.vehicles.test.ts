/**
 * Record neighbours: previous/next on the vehicle list, through search and filters.
 */

import { describe, expect, it } from 'vitest';
import { listIds, nb, neighbours, neighboursFixture } from './neighbours.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Record neighbours', () => {
  neighboursFixture('test-neighbours-vehicles');

  it('places a vehicle by name in either direction', async () => {
    const { alphaId, bravoId, charlieId } = nb;
    expect(await neighbours(`/v1/vehicles/${bravoId}/neighbours`)).toEqual({
      previousId: alphaId,
      nextId: charlieId,
      position: 2,
      total: 3,
    });
    expect(await neighbours(`/v1/vehicles/${alphaId}/neighbours?dir=desc`)).toEqual({
      previousId: bravoId,
      nextId: null,
      position: 3,
      total: 3,
    });
  });

  it('follows the vehicle list through a search, the active flag and a status filter', async () => {
    const { bravoId, charlieId } = nb;
    expect(await neighbours(`/v1/vehicles/${charlieId}/neighbours?search=a`)).toMatchObject({
      total: 3,
    });
    expect(await neighbours(`/v1/vehicles/${bravoId}/neighbours?search=charlie`)).toEqual({
      previousId: null,
      nextId: null,
      position: null,
      total: 1,
    });
    expect((await neighbours(`/v1/vehicles/${bravoId}/neighbours?isActive=false`)).total).toBe(0);
    // No tracker has spoken, so every unit is offline and the order is the list's.
    const offline = await listIds('/v1/vehicles?status=offline&sort=lastSeen&dir=desc');
    expect(offline).toHaveLength(3);
    const middle = await neighbours(
      `/v1/vehicles/${offline[1]}/neighbours?status=offline&sort=lastSeen&dir=desc`
    );
    expect(middle).toEqual({
      previousId: offline[0],
      nextId: offline[2],
      position: 2,
      total: 3,
    });
  });
});
