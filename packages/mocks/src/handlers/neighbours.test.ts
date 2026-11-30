import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node.js';

/**
 * The demo's previous/next walks the rows its lists return, in their order,
 * so a full page in demo mode steps through what the table showed.
 */
async function get<T>(path: string): Promise<T> {
  const response = await fetch(`http://demo.test/api${path}`);
  return (await response.json()) as T;
}

interface Neighbours {
  previousId: string | null;
  nextId: string | null;
  position: number | null;
  total: number;
}

const ids = async (path: string) =>
  (await get<{ data: Array<{ id: string }> }>(path)).data.map((row) => row.id);

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('neighbour handlers', () => {
  it('places a trip in the list order under the same sort', async () => {
    const page = await get<{ data: Array<{ id: string }> }>(
      '/v1/trips?sort=distance&dir=asc&limit=100000'
    );
    const order = page.data.map((row) => row.id);
    const answer = await get<Neighbours>(`/v1/trips/${order[1]}/neighbours?sort=distance&dir=asc`);
    expect(answer).toEqual({
      previousId: order[0],
      nextId: order[2],
      position: 2,
      // The whole list, not the page the table had loaded.
      total: order.length,
    });
  });

  it('places a vehicle in the list order, and one the search drops nowhere', async () => {
    const order = await ids('/v1/vehicles?sort=name&dir=desc&limit=1000');
    const last = order[order.length - 1];
    expect(await get<Neighbours>(`/v1/vehicles/${last}/neighbours?sort=name&dir=desc`)).toEqual({
      previousId: order[order.length - 2],
      nextId: null,
      position: order.length,
      total: order.length,
    });
    const missing = await get<Neighbours>(`/v1/vehicles/${last}/neighbours?search=zzzz-none`);
    expect(missing).toEqual({ previousId: null, nextId: null, position: null, total: 0 });
  });
});
