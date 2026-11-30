import { HttpResponse, http } from 'msw';
import { driverDetails, drivers, faker, id, iso } from '../data';
import { geofences } from '../operations';
import { json, problem } from './support';

type Fields = Record<string, unknown>;

const body = (request: Request) => request.json().catch(() => ({})) as Promise<Fields>;
const at = <T extends { id: string }>(rows: T[], rowId: unknown) =>
  rows.findIndex((row) => row.id === rowId);

/**
 * Geofences and drivers are kept in the shared fixtures, so a record made in
 * the demo is in the list the moment the dialog closes. Without these the
 * generic fallback answered `{success:true}`: the toast said "created" and the
 * list never changed.
 */
export const directoryWriteHandlers = [
  http.post('*/v1/geofences', async ({ request }) => {
    const fields = await body(request);
    if (typeof fields.name !== 'string' || !fields.name) return problem(400, 'name is required');
    const row = {
      ...geofences[0],
      description: null,
      geometry: null,
      groupId: null,
      group: null,
      vehicleCount: 0,
      eventCount: 0,
      ...fields,
      id: id('geo'),
      isActive: true,
      createdAt: iso(new Date()),
      updatedAt: iso(new Date()),
    };
    geofences.unshift(row);
    return json({ ...row, vehicles: [] }, { status: 201 });
  }),
  http.patch('*/v1/geofences/:id', async ({ params, request }) => {
    const index = at(geofences, params.id);
    if (index < 0) return new HttpResponse(null, { status: 404 });
    Object.assign(geofences[index], await body(request), { updatedAt: iso(new Date()) });
    return json({ ...geofences[index], vehicles: [] });
  }),
  http.delete('*/v1/geofences/:id', ({ params }) => {
    const index = at(geofences, params.id);
    if (index < 0) return new HttpResponse(null, { status: 404 });
    geofences.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('*/v1/drivers', async ({ request }) => {
    const fields = await body(request);
    if (typeof fields.name !== 'string' || !fields.name) return problem(400, 'name is required');
    const row = {
      phone: null,
      email: null,
      licenseNumber: null,
      licenseExpiry: null,
      driverKey: faker.string.numeric(10),
      iButtonId: null,
      isActive: true,
      ...fields,
      id: id('drv'),
      createdAt: iso(new Date()),
      updatedAt: iso(new Date()),
    } as (typeof drivers)[number];
    drivers.unshift(row);
    driverDetails.unshift({ ...row, vehicles: [], vehicleCount: 0 });
    return json(row, { status: 201 });
  }),
  http.patch('*/v1/drivers/:id', async ({ params, request }) => {
    const index = at(drivers, params.id);
    if (index < 0) return new HttpResponse(null, { status: 404 });
    const changes = { ...(await body(request)), updatedAt: iso(new Date()) };
    Object.assign(drivers[index], changes);
    Object.assign(driverDetails[at(driverDetails, params.id)], changes);
    return json(drivers[index]);
  }),
  http.delete('*/v1/drivers/:id', ({ params }) => {
    const index = at(drivers, params.id);
    if (index < 0) return new HttpResponse(null, { status: 404 });
    drivers.splice(index, 1);
    driverDetails.splice(at(driverDetails, params.id), 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
