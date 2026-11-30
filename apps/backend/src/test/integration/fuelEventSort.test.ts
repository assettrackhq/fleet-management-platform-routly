/**
 * Fuel event ordering, over real Postgres. `fuelEventOrderBy` builds raw SQL
 * that had never run against a database, and every key has a row separating it
 * from the others, so a fallback or a constant volume changes this order.
 */
import { describe, expect, it } from 'vitest';
import { FUEL_EVENT_SORTS } from '../../services/fuel/eventSort.js';
import {
  DIRS,
  EVENTS,
  EXPECTED,
  events,
  fuelEventSortFixture,
  get,
  RANGE,
  rowLead,
  SEED,
  seedLead,
} from './fuelEventSort.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Fuel event sort', () => {
  fuelEventSortFixture();

  it('orders by every fuel key in both directions', async () => {
    for (const sort of FUEL_EVENT_SORTS) {
      for (const dir of DIRS) {
        const rows = await events(sort, dir);
        const expected = EXPECTED[sort][dir];
        const ids = expected.map(
          (index) => `01900000-0000-7000-8000-${String(index).padStart(12, '0')}`
        );
        expect(
          rows.map((r) => r.id),
          `${sort}/${dir}`
        ).toEqual(ids);
        const leads = expected.map((index) => seedLead[sort](SEED[index]));
        expect(rows.map(rowLead[sort]), `${sort}/${dir} values`).toEqual(leads);
      }
    }
  });

  it('pages one row at a time without repeating or dropping a row', async () => {
    for (const sort of FUEL_EVENT_SORTS) {
      for (const dir of DIRS) {
        const all = (await events(sort, dir)).map((row) => row.id);
        const paged: string[] = [];
        for (let page = 1; page <= all.length; page++) {
          const rows = await events(sort, dir, 1, page);
          expect(rows, `${sort}/${dir} page ${page}`).toHaveLength(1);
          paged.push(rows[0].id);
        }
        expect(paged, `${sort}/${dir}`).toEqual(all);
      }
    }
  });

  it('rejects a sort key outside the whitelist with 400', async () => {
    for (const path of [EVENTS, `${EVENTS}/export`]) {
      const response = await get(`${path}?${RANGE}&sort=bogus`);
      expect(response.statusCode, path).toBe(400);
    }
  });

  it('exports with every sort key and direction', async () => {
    for (const sort of FUEL_EVENT_SORTS) {
      for (const dir of DIRS) {
        const response = await get(`${EVENTS}/export?${RANGE}&sort=${sort}&dir=${dir}`);
        expect(response.statusCode, `${sort}/${dir}`).toBe(200);
        expect(response.headers['content-type']).toContain('text/csv');
      }
    }
  });
});
