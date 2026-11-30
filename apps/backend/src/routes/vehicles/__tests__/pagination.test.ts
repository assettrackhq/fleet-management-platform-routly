import { describe, expect, it } from 'vitest';
import { COLLECTION_MAX_LIMIT } from '../../../schemas/common.js';
import { vehicleQuerySchema } from '../schemas.js';

/**
 * The fleet screen holds every vehicle at once — it draws them all on a map,
 * filters them in memory and counts them by status — so it fetches the whole
 * list rather than a page of it. At a ceiling of 100 a fleet of a thousand cost
 * ten round trips, each paying for its own pair of ClickHouse scans, and the
 * client capped itself at ten pages and silently showed less.
 *
 * The ceiling is the contract between the two. If it moves here without moving
 * in the app, the app asks for a page the server refuses and the fleet screen
 * shows nothing at all.
 */
describe('the fleet page ceiling', () => {
  it('lets a client ask for a whole fleet in one request', () => {
    expect(vehicleQuerySchema.parse({ limit: String(COLLECTION_MAX_LIMIT) }).limit).toBe(
      COLLECTION_MAX_LIMIT
    );
  });

  it('refuses a page above the ceiling rather than quietly clamping it', () => {
    // Silently returning fewer rows than asked for is what the app cannot
    // detect: it would draw a partial fleet and call it the fleet.
    expect(() => vehicleQuerySchema.parse({ limit: String(COLLECTION_MAX_LIMIT + 1) })).toThrow();
  });

  it('still defaults to a small page for everything that is not the fleet screen', () => {
    expect(vehicleQuerySchema.parse({}).limit).toBe(20);
  });
});
