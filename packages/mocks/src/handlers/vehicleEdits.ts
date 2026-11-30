import { HttpResponse, http } from 'msw';
import { customFieldError, validateDemoCustomFields } from '../customFields';
import { drivers, groups, iso, vehicles } from '../data';
import { fixtureUuid } from '../fixtureUuid';
import { recordChange } from './changes';
import { json, problem } from './support';

/**
 * Creating and editing units, as the API answers the demo's org ADMIN.
 *
 * Without these the generic `{ success: true }` answered every save and the
 * properties panel re-read the old values, so each section looked to have
 * refused its edit. Saves land on the in-memory fleet, every list and panel
 * reads the change back, and the unit's timeline shows it as a change.
 */

type Row = (typeof vehicles)[number];

function readBody(request: Request): Promise<Record<string, unknown>> {
  return request.json().catch(() => ({})) as Promise<Record<string, unknown>>;
}

/** Applies a create or update body to a row, relations resolved as the API includes them. */
function apply(row: Row, body: Record<string, unknown>): void {
  const fields = body;
  Object.assign(row, fields, { updatedAt: iso(new Date()) });
  if ('driverId' in fields) row.driver = drivers.find((d) => d.id === fields.driverId) ?? null;
  if ('groupId' in fields) row.group = groups.find((g) => g.id === fields.groupId) ?? null;
}

let created = 0;

export const vehicleEditHandlers = [
  http.post('*/v1/vehicles', async ({ request }) => {
    const body = await readBody(request);
    if (['ident', 'provider', 'providerDeviceId'].some((key) => key in body)) {
      return problem(400, 'Tracker identity must be written through devices');
    }
    if (typeof body.name !== 'string' || typeof body.plateNumber !== 'string') {
      return problem(400, 'name and plateNumber are required');
    }
    const fields = validateDemoCustomFields(
      body.customFields === undefined ? {} : body.customFields
    );
    if (!fields.success) return customFieldError(fields.error.issues, 'customFields.');
    body.customFields = fields.data;
    created += 1;
    const stamp = iso(new Date());
    const row = {
      id: fixtureUuid(`veh_demo_${created}`),
      name: body.name,
      plateNumber: body.plateNumber,
      assetClass: 'POWERED',
      speedLimit: 90,
      isActive: true,
      driver: null,
      group: null,
      createdAt: stamp,
      updatedAt: stamp,
      lastPosition: null,
      todayStats: {
        distance: 0,
        maxSpeed: 0,
        avgSpeed: 0,
        points: 0,
        trips: 0,
        speedingCount: 0,
        harshCount: 0,
        idleMinutes: 0,
        fuelUsed: 0,
      },
    } as unknown as Row;
    apply(row, body);
    vehicles.push(row);
    recordChange('vehicle', row.id, {}, { name: row.name });
    return json(row, { status: 201 });
  }),

  http.patch('*/v1/vehicles/:id/status', async ({ params, request }) => {
    const row = vehicles.find((v) => v.id === params.id);
    if (!row) return new HttpResponse(null, { status: 404 });
    const { isActive } = await readBody(request);
    recordChange('vehicle', row.id, row, { isActive });
    apply(row, { isActive: isActive === true });
    return json({ message: isActive ? 'Vehicle activated' : 'Vehicle deactivated', vehicle: row });
  }),

  http.patch('*/v1/vehicles/:id', async ({ params, request }) => {
    const row = vehicles.find((v) => v.id === params.id);
    if (!row) return new HttpResponse(null, { status: 404 });
    const body = await readBody(request);
    if (['ident', 'provider', 'providerDeviceId'].some((key) => key in body)) {
      return problem(400, 'Tracker identity must be written through devices');
    }
    if (body.customFields !== undefined) {
      const fields = validateDemoCustomFields(body.customFields);
      if (!fields.success) return customFieldError(fields.error.issues, 'customFields.');
      body.customFields = fields.data;
    }
    recordChange('vehicle', row.id, row, body);
    apply(row, body);
    return json(row);
  }),
];
