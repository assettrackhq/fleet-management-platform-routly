import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node';

/**
 * The list answers an order, because the route does: since the units table
 * stopped sorting its own page, a header click in the demo only changed the
 * query string and brought the same rows back.
 */

beforeAll(() => server.listen());
afterAll(() => server.close());

interface List {
  data: { name: string; todayStats?: { distance?: number } | null }[];
}

async function list(query: string): Promise<List> {
  const response = await fetch(`http://test.local/v1/vehicles?limit=100&${query}`);
  return (await response.json()) as List;
}

describe('the vehicles list order', () => {
  it('orders by distance, and reverses it', async () => {
    const up = (await list('sort=distance')).data.map((row) => row.todayStats?.distance ?? 0);
    const down = (await list('sort=distance&dir=desc')).data.map(
      (row) => row.todayStats?.distance ?? 0
    );

    expect(up).toEqual([...up].sort((a, b) => a - b));
    expect(down).toEqual([...up].reverse());
  });

  it('orders by name when nothing asks for anything else', async () => {
    const names = (await list('')).data.map((row) => row.name);

    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('keeps a retired sort key from reshuffling anything', async () => {
    const names = (await list('sort=sensor-fuelLevel')).data.map((row) => row.name);

    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});
