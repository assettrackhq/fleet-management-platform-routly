import { describe, expect, it } from 'vitest';
import { fetchSortedPage, fetchStandardPage } from '../../../services/vehicles/list/fetch.js';
import { BATCH, END, rows, START, sortedOptions, stubFleet } from './listFetchPaging.fixture.js';

describe('fetchStandardPage', () => {
  it('shows a duplicate name on exactly one page', async () => {
    const fleet = rows(4, () => 'Same');
    const { fastify } = stubFleet(fleet);

    const first = await fetchStandardPage(fastify, {}, 1, 2, 'asc', START, END);
    const second = await fetchStandardPage(fastify, {}, 2, 2, 'asc', START, END);
    const seen = [...first.vehicles, ...second.vehicles].map((vehicle) => vehicle.id);

    expect(seen.slice().sort()).toEqual(fleet.map((row) => row.id));
  });
});

describe('fetchSortedPage', () => {
  it('slices the asked-for window and counts the whole filtered set', async () => {
    const fleet = rows(25);
    const { fastify } = stubFleet(fleet);

    const page = await fetchSortedPage(fastify, {}, sortedOptions(3, 10));

    expect(page.total).toBe(25);
    expect(page.vehicles.map((vehicle) => vehicle.id)).toEqual(
      fleet.slice(20, 25).map((row) => row.id)
    );
    expect(page.vehicleIdentMap.size).toBe(5);
  });

  it('covers the fleet exactly once across its pages', async () => {
    const fleet = rows(7, (index) => (index % 2 === 0 ? 'Even' : 'Odd'));
    const { fastify } = stubFleet(fleet);

    const seen: string[] = [];
    for (const page of [1, 2, 3]) {
      const result = await fetchSortedPage(fastify, {}, sortedOptions(page, 3));
      seen.push(...result.vehicles.map((vehicle) => vehicle.id));
    }

    expect(seen.slice().sort()).toEqual(fleet.map((row) => row.id));
  });

  it('keeps every telemetry round trip bounded, whatever the fleet size', async () => {
    const { fastify, positionBatches } = stubFleet(rows(1200));

    await fetchSortedPage(fastify, {}, sortedOptions(1, 20));

    expect(positionBatches.length).toBeGreaterThan(1);
    expect(Math.max(...positionBatches)).toBeLessThanOrEqual(BATCH);
  });

  it('asks for the day stats of the page, not of the fleet', async () => {
    const { fastify, statsIdents } = stubFleet(rows(1200));

    await fetchSortedPage(fastify, {}, sortedOptions(1, 20));

    expect(statsIdents).toHaveLength(20);
  });
});

/**
 * The driver order over two pages.
 *
 * Driver names repeat far harder than vehicle names — a fleet of forty vans
 * and six drivers has six distinct keys — so the comparator's identity
 * tiebreak is the only thing between it and rows that repeat on page 2 while
 * others vanish. The stub returns ties the other way round every second
 * query, which is all SQL promises.
 */
describe('fetchSortedPage — driver order', () => {
  const driverOptions = (page: number, limit: number, sort: 'driver' | 'driverSince') => ({
    ...sortedOptions(page, limit),
    sort,
  });

  it('covers the fleet exactly once when several units share a driver', async () => {
    // Two drivers over nine units called the same thing: name and driver both
    // tie, so only the id tiebreak separates them and the candidate query is
    // free to reorder between pages.
    const fleet = rows(9, () => 'Same');
    const { fastify } = stubFleet(fleet, (row) => (row.id.slice(-1) < '3' ? 'drv-a' : 'drv-b'));

    const seen: string[] = [];
    for (const page of [1, 2, 3]) {
      const result = await fetchSortedPage(fastify, {}, driverOptions(page, 3, 'driver'));
      seen.push(...result.vehicles.map((vehicle) => vehicle.id));
    }

    expect(seen.slice().sort()).toEqual(fleet.map((row) => row.id));
  });

  it('puts the units nobody is driving last, in both directions', async () => {
    const fleet = rows(4);
    const { fastify } = stubFleet(fleet, (row) => (row.id.endsWith('0') ? 'drv-a' : null));

    for (const dir of ['asc', 'desc'] as const) {
      const page = await fetchSortedPage(fastify, {}, { ...driverOptions(1, 4, 'driver'), dir });
      expect(page.vehicles[0]?.id).toBe(fleet[0].id);
    }
  });

  it('keeps the current-driver lookup bounded over a large fleet', async () => {
    const { fastify, driverIdBatches } = stubFleet(rows(1200));

    const page = await fetchSortedPage(fastify, {}, driverOptions(1, 20, 'driverSince'));

    expect(driverIdBatches.length).toBeGreaterThan(1);
    expect(Math.max(...driverIdBatches)).toBeLessThanOrEqual(BATCH);
    // Only the page's slice travels back to the caller.
    expect(page.currentDrivers?.size).toBe(20);
  });

  it('resolves nothing of the sort for an order that does not need it', async () => {
    const { fastify, driverIdBatches } = stubFleet(rows(50));

    const page = await fetchSortedPage(fastify, {}, sortedOptions(1, 20));

    expect(driverIdBatches).toEqual([]);
    expect(page.currentDrivers).toBeUndefined();
  });
});
