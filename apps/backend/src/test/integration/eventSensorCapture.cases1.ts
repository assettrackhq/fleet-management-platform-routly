import { eventTypeOfSlug } from '@routly/shared';

import { expect, it } from 'vitest';
import {
  admin,
  app,
  get,
  POINT_SLUG,
  prisma,
  STATE_SLUG,
  scoped,
  vehicleId,
} from './eventSensorCapture.fixture.js';
export function cases1() {
  it('stores each value from the last message at or before the event, null when none is recent', async () => {
    const event = await prisma.event.findFirstOrThrow({
      where: { vehicleId, type: eventTypeOfSlug(POINT_SLUG) },
    });
    expect((event.data as Record<string, unknown>).sensorValues).toEqual({
      fuel_level: { value: 49, unit: 'L' },
      temperature: { value: -18, unit: '°C' },
      rpm: { value: null, unit: 'rpm' },
      load_weight: { value: null, unit: 'kg' },
    });
  });

  it('returns them on the journal rows, the state’s from the event that opened it', async () => {
    const { status, body } = await get(`/v1/events/journal?vehicleId=${vehicleId}`);
    expect(status).toBe(200);
    const point = body.data.find(
      (row: { type: string }) => row.type === eventTypeOfSlug(POINT_SLUG)
    );
    expect(point.sensorValues.fuel_level).toEqual({ value: 49, unit: 'L' });
    expect(point.metrics).not.toHaveProperty('sensorValues');

    const state = body.data.find(
      (row: { source: string; type: string }) =>
        row.source === 'activity' && row.type === STATE_SLUG
    );
    expect(state.sensorValues).toMatchObject({
      fuel_level: { value: 48.5, unit: 'L' },
      temperature: { value: -18, unit: '°C' },
    });
  });

  it('keeps them behind the vehicle grant', async () => {
    const { status, body } = await get(`/v1/events/journal?vehicleId=${vehicleId}`, scoped());
    expect(status).toBe(200);
    expect(body.data).toEqual([]);
  });

  it('lists the sensor types the units carry for the Output tab, admins only', async () => {
    const { status, body } = await get('/v1/admin/sensor-types');
    expect(status).toBe(200);
    expect(body.data).toEqual([
      { type: 'rpm', units: 1 },
      { type: 'fuel_level', units: 1 },
      { type: 'temperature', units: 1 },
    ]);
    expect((await get('/v1/admin/sensor-types', scoped())).status).toBe(403);
  });

  // customFields went in #267; fields and the include* switches in #274.
  it('accepts sensor types in the output, refuses text ones, and drops removed settings', async () => {
    const create = (outputConfig: Record<string, unknown>, slug: string) =>
      app.inject({
        method: 'POST',
        url: '/v1/admin/event-types',
        headers: admin(),
        payload: {
          name: slug,
          slug,
          triggerType: 'THRESHOLD',
          triggerConfig: { field: 'speed', operator: 'gt', value: 90 },
          outputConfig,
        },
      });
    expect((await create({ sensors: ['driver_id'] }, 'capture-bad')).statusCode).toBe(400);
    const removed = {
      customFields: { a: 1 },
      fields: ['speed'],
      includeLocation: false,
      includeSpeed: true,
      includeDuration: true,
    };
    const made = await create({ sensors: ['door', 'door'], ...removed }, 'capture-ok');
    expect(made.statusCode, made.body).toBe(201);
    const output = made.json().outputConfig;
    await prisma.eventTypeConfig.delete({ where: { slug: 'capture-ok' } });
    expect(output).toEqual({ sensors: ['door'] });
  });
}
