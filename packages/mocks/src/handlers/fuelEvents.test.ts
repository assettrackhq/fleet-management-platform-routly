import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node.js';

/**
 * The demo table's order, through HTTP: the server sorts a page, so a header
 * click in the demo has to reach the handler. Without it every click returned
 * the same newest-first rows and the table looked broken.
 */

interface Row {
  timestamp: string;
  volume: number;
  vehicleName: string;
}

const BASE = 'http://demo.test/api/v1/fuel/events';

async function rows(query: string): Promise<Row[]> {
  const response = await fetch(`${BASE}?limit=100&${query}`);
  const body = (await response.json()) as { data: Row[] };
  return body.data;
}

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('demo fuel event order', () => {
  it('reads newest first by default', async () => {
    const times = (await rows('')).map((row) => row.timestamp);
    expect(times).toEqual([...times].sort().reverse());
  });

  it('orders by volume, both ways', async () => {
    const desc = (await rows('sort=volume&dir=desc')).map((row) => row.volume);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const asc = (await rows('sort=volume&dir=asc')).map((row) => row.volume);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
  });

  it('orders by the vehicle name', async () => {
    const names = (await rows('sort=vehicle&dir=asc')).map((row) => row.vehicleName);
    expect(names).toEqual([...names].sort());
  });
});
