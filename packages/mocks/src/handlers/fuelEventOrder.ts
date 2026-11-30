import type { FuelEventFixture } from '../operations';

/**
 * The fuel events table's order in the demo, as the API builds it: the
 * requested column, then newest first, then id. Without the last two a tie is
 * free to come back in another arrangement on the next page, so a paged list
 * would show one event twice and another not at all.
 */

type Key = string | number | null;

const KEY: Record<string, (row: FuelEventFixture) => Key> = {
  timestamp: (row) => row.timestamp,
  vehicle: (row) => row.vehicleName,
  // Postgres' own null order: last going up, first going down.
  driver: (row) => row.driverName,
  type: (row) => row.type,
  volume: (row) => row.volume,
};

export function orderFuelEvents(
  rows: FuelEventFixture[],
  sort: string,
  dir: string
): FuelEventFixture[] {
  const key = KEY[sort] ?? KEY.timestamp;
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const [left, right] = [key(a), key(b)];
    if (left !== right) {
      if (left === null) return sign;
      if (right === null) return -sign;
      return (left < right ? -1 : 1) * sign;
    }
    if (a.timestamp !== b.timestamp) return a.timestamp < b.timestamp ? 1 : -1;
    return a.id < b.id ? -1 : 1;
  });
}
