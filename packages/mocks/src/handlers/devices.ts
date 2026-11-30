import { HttpResponse, http } from 'msw';
import { iso, vehicles } from '../data';
import { deviceIdentities, identityOf } from '../data/deviceIdentity';
import { fixtureUuid } from '../fixtureUuid';
import { type DemoDeviceType, deviceTypeNamed, deviceTypes } from '../operations/deviceTypes';
import { vehicleDevice } from '../vehicleData';
import { deviceWarnings } from './deviceWarnings';
import { saveStockDevice, stockDevices } from './stockDevices';
import { json, problem, qp } from './support';

/**
 * Devices (#109) as the API answers the demo's org ADMIN: one per demo unit,
 * typed from the catalogue, its properties validated against the type and its
 * secrets kept here, answered only as "set". Identity is stored on the device;
 * vehicle responses project its current values.
 */

type Vehicle = (typeof vehicles)[number];
interface Def {
  key: string;
  type: string;
  required?: boolean;
  options?: readonly string[];
  default?: unknown;
}

interface DemoDevice {
  id: string;
  deviceTypeId: string | null;
  properties: Record<string, unknown>;
  secrets: Map<string, string>;
}

const state = new Map<string, DemoDevice>();

function defaults(type: DemoDeviceType | undefined): Record<string, unknown> {
  const defs = (type?.propertySchema ?? []) as Def[];
  return Object.fromEntries(
    defs
      .filter((d) => d.type !== 'secret' && d.default !== undefined)
      .map((d) => [d.key, d.default])
  );
}

function deviceOf(vehicle: Vehicle): DemoDevice {
  let device = state.get(vehicle.id);
  if (!device) {
    const type = deviceTypeNamed(vehicleDevice(vehicle).type);
    const properties = { ...defaults(type), ...(type ? { apn: 'internet.demo' } : {}) };
    device = {
      id: fixtureUuid(`dev_${vehicle.id}`),
      deviceTypeId: type?.id ?? null,
      properties,
      secrets: new Map(),
    };
    state.set(vehicle.id, device);
  }
  return device;
}

function present(vehicle: Vehicle) {
  const device = deviceOf(vehicle);
  const row = vehicle as Vehicle & Record<string, unknown>;
  return {
    id: device.id,
    organizationId: fixtureUuid('org_demo_fleet'),
    deviceTypeId: device.deviceTypeId,
    deviceType: deviceTypes.find((t) => t.id === device.deviceTypeId) ?? null,
    ident: identityOf(vehicle).ident,
    phone: row.simPhone ?? null,
    provider: identityOf(vehicle).provider,
    providerDeviceId: identityOf(vehicle).providerDeviceId,
    properties: device.properties,
    installedAt: row.deviceInstalledAt ?? null,
    vehicleId: vehicle.id,
    secrets: [...device.secrets.keys()].sort().map((key) => ({ key, updatedAt: iso(new Date()) })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The API's property check, short: unknown keys, wrong types, a missing required one. */
function check(defs: Def[], properties: Record<string, unknown>): string | null {
  for (const [key, value] of Object.entries(properties)) {
    const def = defs.find((d) => d.key === key);
    if (!def || def.type === 'secret') return `properties.${key}: not a property of this type`;
    if (value === null) continue;
    const ok =
      def.type === 'number'
        ? typeof value === 'number'
        : def.type === 'boolean'
          ? typeof value === 'boolean'
          : def.type === 'enum'
            ? def.options?.includes(String(value))
            : typeof value === 'string';
    if (!ok) return `properties.${key}: wrong type`;
  }
  const missing = defs.find((d) => d.required && d.type !== 'secret' && properties[d.key] == null);
  return missing ? `properties.${missing.key}: required` : null;
}

export const deviceHandlers = [
  http.post('*/v1/devices', async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const vehicle = vehicles.find((entry) => entry.id === body.vehicleId);
    if (!vehicle) return HttpResponse.json(saveStockDevice(body), { status: 201 });
    const device = deviceOf(vehicle);
    device.deviceTypeId = typeof body.deviceTypeId === 'string' ? body.deviceTypeId : null;
    const identity = {
      ...identityOf(vehicle),
      ident: typeof body.ident === 'string' ? body.ident : null,
    };
    deviceIdentities.set(vehicle.id, identity);
    return HttpResponse.json(
      { ...present(vehicle), warnings: deviceWarnings(identity.ident) },
      { status: 201 }
    );
  }),
  http.get('*/v1/device-types', () => json({ data: deviceTypes })),

  http.get('*/v1/devices', ({ request }) => {
    const vehicleId = qp(request, 'vehicleId');
    const rows = vehicles.filter((v) => (vehicleId ? v.id === vehicleId : true));
    return json({ data: [...rows.map(present), ...(!vehicleId ? stockDevices.values() : [])] });
  }),

  http.patch('*/v1/devices/:id', async ({ params, request }) => {
    const stock = stockDevices.get(String(params.id));
    if (stock)
      return json(saveStockDevice((await request.json()) as Record<string, unknown>, stock));
    const vehicle = vehicles.find((v) => deviceOf(v).id === params.id);
    if (!vehicle) return new HttpResponse(null, { status: 404 });
    const device = deviceOf(vehicle);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    if (body.deviceTypeId !== undefined && body.deviceTypeId !== device.deviceTypeId) {
      device.deviceTypeId = (body.deviceTypeId as string | null) ?? null;
      device.properties = defaults(deviceTypes.find((t) => t.id === device.deviceTypeId));
      device.secrets.clear();
    }
    if (body.properties) {
      const defs = (deviceTypes.find((t) => t.id === device.deviceTypeId)?.propertySchema ??
        []) as Def[];
      const merged = { ...device.properties, ...(body.properties as Record<string, unknown>) };
      const error = check(defs, merged);
      if (error) return problem(400, error);
      device.properties = Object.fromEntries(Object.entries(merged).filter(([, v]) => v != null));
    }
    for (const [key, value] of Object.entries((body.secrets ?? {}) as Record<string, unknown>)) {
      if (typeof value === 'string' && value) device.secrets.set(key, value);
      else device.secrets.delete(key);
    }
    const identity = { ...identityOf(vehicle) };
    const mirror: Record<string, unknown> = {};
    if (body.ident !== undefined) identity.ident = body.ident as string | null;
    if (body.phone !== undefined) mirror.simPhone = body.phone;
    if (body.provider !== undefined) identity.provider = body.provider as string | null;
    if (body.providerDeviceId !== undefined)
      identity.providerDeviceId = body.providerDeviceId as string | null;
    if (body.installedAt !== undefined) mirror.deviceInstalledAt = body.installedAt;
    deviceIdentities.set(vehicle.id, identity);
    Object.assign(vehicle, mirror, { updatedAt: iso(new Date()) });
    return json({ ...present(vehicle), warnings: deviceWarnings(identity.ident) });
  }),
];
