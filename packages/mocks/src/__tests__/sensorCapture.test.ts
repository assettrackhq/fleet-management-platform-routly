import { CAPTURABLE_SENSOR_TYPES } from '@routly/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { categoryOf } from '../data';
import { server } from '../node.js';
import { get } from './demoApi';

/**
 * The demo's captured sensor values (#267): the event types name what they
 * capture, their events carry it in the journal as the API answers it, and
 * the Output tab is offered what the demo fleet's units carry.
 */

beforeAll(() => server.listen());
afterAll(() => server.close());

type Values = Record<string, { value: number | null; unit: string | null }>;
interface Row {
  source: string;
  type: string;
  vehicleId: string;
  metrics: Record<string, unknown>;
  sensorValues: Values;
}
interface EventTypeRow {
  slug: string;
  outputConfig?: { sensors?: string[] };
}

describe('demo captured sensor values', () => {
  it('names only sensor types a value can be captured from', async () => {
    const { data } = await get<{ data: EventTypeRow[] }>('/v1/admin/event-types');
    const capturing = data.filter((row) => row.outputConfig?.sensors?.length);
    expect(capturing.map((row) => row.slug)).toContain('harsh_braking');
    for (const row of capturing) {
      for (const type of row.outputConfig?.sensors ?? []) {
        expect(CAPTURABLE_SENSOR_TYPES as readonly string[]).toContain(type);
      }
    }
  });

  it('carries them on the journal rows of those types, apart from the metrics', async () => {
    const page = await get<{ data: Row[] }>(
      '/v1/events/journal?types=HARSH_BRAKING&sources=event&limit=200'
    );
    expect(page.data.length).toBeGreaterThan(0);
    for (const row of page.data) {
      expect(Object.keys(row.sensorValues)).toEqual(['speed', 'load_weight', 'rpm']);
      expect(row.metrics).not.toHaveProperty('sensorValues');
      expect(row.sensorValues.speed.value).toBe(row.metrics.speed);
      const cat = categoryOf.get(row.vehicleId);
      // A load cell only on trucks and trailers; a trailer has no engine.
      if (cat !== 'truck' && cat !== 'trailer')
        expect(row.sensorValues.load_weight.value).toBeNull();
      if (cat === 'trailer') expect(row.sensorValues.rpm.value).toBeNull();
      else expect(row.sensorValues.rpm.value).toBeGreaterThan(0);
    }
  });

  it('reads a fill’s fuel level as the level the fill left', async () => {
    const page = await get<{ data: Row[] }>(
      '/v1/events/journal?types=FUEL_FILL&sources=event&limit=50'
    );
    expect(page.data.length).toBeGreaterThan(0);
    for (const row of page.data) {
      const level = Math.round(Number(row.metrics.newLevel) * 10) / 10;
      expect(row.sensorValues.fuel_level).toEqual({ value: level, unit: 'L' });
    }
  });

  it('offers the Output tab what the units carry, never a text sensor', async () => {
    const { data } = await get<{ data: { type: string; units: number }[] }>(
      '/v1/admin/sensor-types'
    );
    const types = data.map((row) => row.type);
    expect(types).toEqual(expect.arrayContaining(['speed', 'fuel_level', 'temperature']));
    expect(types).not.toContain('driver_id');
    expect(data.every((row) => row.units > 0)).toBe(true);
  });
});
