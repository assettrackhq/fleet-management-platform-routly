import { VehiclesQueryParamsSchema } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { sortVehicles } from './sortVehicles';

/**
 * The demo answers `/v1/vehicles` from here, so this is the only thing
 * standing between a header click on demo.routly.app and the same rows
 * coming back in the same order. The real route's rules, repeated: a missing
 * reading sorts last in both directions and ties break by name.
 */
const row = (
  name: string,
  extra: {
    speed?: number;
    driver?: { name: string; since: string | null } | null;
  } = {}
) => ({
  name,
  lastPosition: extra.speed === undefined ? null : ({ speed: extra.speed } as never),
  currentDriver: extra.driver ?? null,
});

const names = (rows: ReturnType<typeof row>[]) => rows.map((r) => r.name);

const anna = { name: 'Anna', since: '2026-10-01T06:00:00.000Z' };
const boris = { name: 'Boris', since: '2026-10-02T06:00:00.000Z' };
const cezary = { name: 'Cezary', since: null };

describe('sortVehicles', () => {
  it('answers every sort key the API accepts', () => {
    // A key the route takes and this ignores is a header that writes a new
    // `?sort=` and brings the same page back — which is how the demo lost
    // sorting the first time.
    const accepted = VehiclesQueryParamsSchema.shape.sort.unwrap().options;
    const rows = [row('Bravo', { speed: 10 }), row('Alpha', { speed: 90 })];

    for (const key of accepted) {
      const forwards = names(sortVehicles(rows, key, 'asc'));
      const backwards = names(sortVehicles(rows, key, 'desc'));
      expect(forwards.slice().sort(), key).toEqual(['Alpha', 'Bravo']);
      if (key !== 'name') continue;
      expect(forwards, key).not.toEqual(backwards);
    }
  });

  it('orders by current driver, blanks last in both directions', () => {
    const rows = [
      row('Delta'),
      row('Charlie', { driver: cezary }),
      row('Alpha', { driver: anna }),
      row('Bravo', { driver: boris }),
    ];

    expect(names(sortVehicles(rows, 'driver', 'asc'))).toEqual([
      'Alpha',
      'Bravo',
      'Charlie',
      'Delta',
    ]);
    expect(names(sortVehicles(rows, 'driver', 'desc'))).toEqual([
      'Charlie',
      'Bravo',
      'Alpha',
      'Delta',
    ]);
  });

  it('orders stints oldest first and leaves the default pairing undated', () => {
    const rows = [
      row('Charlie', { driver: cezary }),
      row('Bravo', { driver: boris }),
      row('Alpha', { driver: anna }),
    ];

    // Cezary is the static default: no stint began, so it sorts with the rest
    // of the blanks rather than at either end of the dated ones.
    expect(names(sortVehicles(rows, 'driverSince', 'asc'))).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(names(sortVehicles(rows, 'driverSince', 'desc'))).toEqual(['Bravo', 'Alpha', 'Charlie']);
  });
});
