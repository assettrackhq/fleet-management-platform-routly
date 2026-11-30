import { SENSOR_TYPES, type SensorType } from '@routly/shared';
import { HttpResponse, http } from 'msw';
import { iso, vehicles } from '../data';
import { deviceTypes } from '../operations/deviceTypes';
import { listOf, lists, own, present, row } from './sensorRows';
import { json, problem } from './support';

const FIELD: Partial<Record<SensorType, string>> = {
  speed: 'speed',
  ignition: 'ignition',
  fuel_level: 'fuelLevel',
  mileage: 'mileage',
};
type Row = ReturnType<typeof row>;

const find = (id: unknown) => vehicles.find((v) => v.id === id);

export const sensorHandlers = [
  http.get('*/v1/vehicles/:id/sensors', ({ params }) => {
    const vehicle = find(params.id);
    if (!vehicle) return problem(404, 'Vehicle not found');
    return json({
      data: listOf(vehicle).map(present),
      fromSensors: true,
      source: own.has(vehicle.id) ? 'unit' : 'mapping',
    });
  }),

  http.post('*/v1/vehicles/:id/sensors', async ({ params, request }) => {
    const vehicle = find(params.id);
    if (!vehicle) return problem(404, 'Vehicle not found');
    const body = (await request.json()) as Partial<Row> & Pick<Row, 'type' | 'name'>;
    const list = listOf(vehicle);
    if (list.some((r) => r.name === body.name)) {
      return problem(409, 'This unit already has a sensor with that name');
    }
    const same = list.filter((r) => r.type === body.type);
    if (same.length > 0 && !SENSOR_TYPES[body.type].multiple) {
      return problem(409, `This unit already has a ${body.type} sensor`);
    }
    const created = row(vehicle, { ...body, index: Math.max(0, ...same.map((r) => r.index)) + 1 });
    list.push(created);
    own.add(vehicle.id);
    return json(present(created), { status: 201 });
  }),

  http.post('*/v1/vehicles/:id/sensors/apply-template', async ({ params, request }) => {
    const vehicle = find(params.id);
    if (!vehicle) return problem(404, 'Vehicle not found');
    const body = (await request.json()) as { deviceTypeId?: string; replace?: boolean };
    const type = deviceTypes.find((t) => t.id === body.deviceTypeId);
    if (!type) return problem(400, 'Name the device type to apply');
    const kept = body.replace ? [] : listOf(vehicle);
    const names = new Set(kept.map((r) => r.name));
    if (type.sensorTemplate.some((e) => names.has(e.name))) {
      return problem(409, 'This unit already has a sensor with that name');
    }
    const added = type.sensorTemplate.map(({ validator: _v, ...entry }) =>
      row(vehicle, { ...entry, config: { ...entry.config } })
    );
    for (const { name, validator } of type.sensorTemplate) {
      const self = added.find((r) => r.name === name);
      if (self && validator) self.validatorId = added.find((r) => r.name === validator)?.id ?? null;
    }
    const list = [...kept, ...added];
    lists.set(vehicle.id, list);
    own.add(vehicle.id);
    return json({ data: list.map(present), fromSensors: true, source: 'unit' });
  }),

  http.post('*/v1/vehicles/:id/sensors/reset', ({ params }) => {
    const vehicle = find(params.id);
    if (!vehicle) return problem(404, 'Vehicle not found');
    lists.delete(vehicle.id);
    own.delete(vehicle.id);
    return json({ data: listOf(vehicle).map(present), fromSensors: true, source: 'mapping' });
  }),

  http.patch('*/v1/vehicles/:id/sensors/:sensorId', async ({ params, request }) => {
    const vehicle = find(params.id);
    const sensor = vehicle ? listOf(vehicle).find((r) => r.id === params.sensorId) : undefined;
    if (!sensor) return problem(404, 'Sensor not found');
    const { type: _type, ...body } = (await request.json()) as Partial<Row>;
    Object.assign(sensor, body, { updatedAt: iso(new Date()) });
    own.add(String(params.id));
    return json(present(sensor));
  }),

  http.delete('*/v1/vehicles/:id/sensors/:sensorId', ({ params }) => {
    const vehicle = find(params.id);
    const list = vehicle ? listOf(vehicle) : [];
    const at = list.findIndex((r) => r.id === params.sensorId);
    if (at < 0) return problem(404, 'Sensor not found');
    list.splice(at, 1);
    own.add(String(params.id));
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('*/v1/vehicles/:id/validate-sensors', async ({ params, request }) => {
    const vehicle = find(params.id);
    if (!vehicle) return problem(404, 'Vehicle not found');
    const body = (await request.json()) as { sensor?: { type: SensorType; parameter: string } };
    if (!body.sensor) return json({ valid: true, errors: [], warnings: [] });
    const position = (vehicle.lastPosition ?? null) as Record<string, unknown> | null;
    const field = FIELD[body.sensor.type];
    const value = position && field ? (position[field] ?? null) : null;
    return json({
      valid: true,
      errors: [],
      warnings: [],
      readings: position
        ? [{ timestamp: position.timestamp ?? null, value, raw: value, converted: true }]
        : [],
    });
  }),
];
