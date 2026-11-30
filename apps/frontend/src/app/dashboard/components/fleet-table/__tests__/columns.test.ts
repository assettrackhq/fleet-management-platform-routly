import { VehiclesQueryParamsSchema } from '@routly/shared';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { buildColumns } from '../columns';
import type { FleetColumnGroup } from '../types';

const t = ((key: string) => key) as TFunction;

const GROUPS: FleetColumnGroup[] = ['identity', 'location', 'sensors', 'driver', 'events', 'today'];

describe('units columns', () => {
  it('places every column in a chooser band', () => {
    const columns = buildColumns(t, []);
    expect(columns.length).toBeGreaterThan(0);
    for (const column of columns) {
      expect(GROUPS, column.key).toContain(column.group);
    }
  });

  it('shows today as two columns and no period band', () => {
    const keys = buildColumns(t, []).map((column) => column.key);
    expect(keys).toContain('trips');
    expect(keys).toContain('distance');
    for (const retired of ['maxSpeed', 'speedingCount', 'idleMinutes', 'fuelUsed']) {
      expect(keys).not.toContain(retired);
    }
  });

  it('locates a unit by place, coordinates, last seen and speed', () => {
    const keys = buildColumns(t, []).map((column) => column.key);
    for (const key of ['place', 'coordinates', 'lastSeen', 'speed']) {
      expect(keys).toContain(key);
    }
  });

  it('offers one speed column however the fleet reports it', () => {
    // `speed` is `alwaysPresent` in the API's channel list, so every fleet
    // reports it and the sensor band offered a second column under the same
    // header — filled from the slower of the two endpoints.
    const columns = buildColumns(t, [
      { key: 'speed', unit: 'km/h', kind: 'number', precision: 0 },
      { key: 'fuelLevel', unit: 'L', kind: 'number', precision: 1 },
    ]);
    const speed = columns.filter((column) => column.label === 'fleet.sensors.speed');

    expect(speed).toHaveLength(1);
    expect(speed[0]).toMatchObject({ key: 'speed', group: 'location', sortField: 'speed' });
    expect(columns.map((column) => column.key)).toContain('sensor-fuelLevel');
  });

  it('offers no ordering for a live channel the server cannot sort', () => {
    // The list endpoint orders by a closed set of keys; a channel is whatever
    // the fleet reports. A header that looks sortable and silently drops the
    // table back to name order is worse than a header that does not.
    const columns = buildColumns(t, [
      { key: 'fuelLevel', unit: 'L', kind: 'number', precision: 1 },
    ]);
    const fuel = columns.find((column) => column.key === 'sensor-fuelLevel');

    expect(fuel).toBeDefined();
    expect(fuel?.sortField).toBeUndefined();
  });

  it('names a driver from the live snapshot, and when the stint began', () => {
    const keys = buildColumns(t, []).map((column) => column.key);
    expect(keys).toContain('driver');
    expect(keys).toContain('driverSince');
    expect(keys).toContain('lastEvent');
  });

  it('only marks a column sortable with a key the list endpoint accepts', () => {
    // The server owns the order, and it validates `sort` against a closed
    // enum. A header offering a key the route does not take is not a 400 — it
    // falls back to name order with the arrow still pointing at the column.
    const accepted = VehiclesQueryParamsSchema.shape.sort.unwrap().options;
    const declared = buildColumns(t, [
      { key: 'fuelLevel', unit: 'L', kind: 'number', precision: 1 },
    ])
      .map((column) => column.sortField)
      .filter((field): field is NonNullable<typeof field> => field !== undefined);

    expect(declared).toContain('driver');
    expect(declared).toContain('driverSince');
    for (const field of declared) {
      expect(accepted, field).toContain(field);
    }
  });
});
