/** Keys the units table stopped building in #90 and the duplicate-speed fix. */
const RETIRED_KEYS = ['maxSpeed', 'speedingCount', 'idleMinutes', 'fuelUsed', 'sensor-speed'];

/** Columns #90 added, in the order the table builds them. */
const ADDED_KEYS = ['coordinates', 'speed', 'driver'];

/**
 * A saved units-table order is a closed list, so one made before #90 hides the
 * columns that release added. Such an order is recognisable by the retired keys
 * it still names: drop those and append the added columns it lacks. An order
 * saved since then names no retired key and is returned untouched.
 */
export function migrateFleetColumns(stored: string[]): string[] {
  if (!stored.some((key) => RETIRED_KEYS.includes(key))) return stored;
  const kept = stored.filter((key) => !RETIRED_KEYS.includes(key));
  return [...kept, ...ADDED_KEYS.filter((key) => !kept.includes(key))];
}
