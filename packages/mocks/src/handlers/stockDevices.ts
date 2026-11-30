import { fixtureUuid } from '../fixtureUuid';
import { deviceTypes } from '../operations/deviceTypes';
import { deviceWarnings } from './deviceWarnings';

interface StockDevice {
  id: string;
  organizationId: string;
  ident: string | null;
  deviceTypeId: string | null;
  deviceType: (typeof deviceTypes)[number] | null;
  phone: string | null;
  provider: string | null;
  providerDeviceId: string | null;
  vehicleId: null;
  installedAt: string | null;
  properties: Record<string, unknown>;
  secrets: { key: string; updatedAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export const stockDevices = new Map<string, StockDevice>();

export function saveStockDevice(body: Record<string, unknown>, existing?: StockDevice) {
  const now = new Date().toISOString();
  const device: StockDevice = existing ?? {
    id: fixtureUuid(`dev_stock_${stockDevices.size + 1}`),
    organizationId: fixtureUuid('org_demo_fleet'),
    ident: null,
    deviceTypeId: null,
    deviceType: null,
    phone: null,
    provider: null,
    providerDeviceId: null,
    vehicleId: null,
    installedAt: null,
    properties: {},
    secrets: [],
    createdAt: now,
    updatedAt: now,
  };
  for (const field of [
    'ident',
    'deviceTypeId',
    'phone',
    'provider',
    'providerDeviceId',
    'installedAt',
  ] as const) {
    if (typeof body[field] === 'string' || body[field] === null) device[field] = body[field];
  }
  device.deviceType = deviceTypes.find((entry) => entry.id === device.deviceTypeId) ?? null;
  device.updatedAt = now;
  stockDevices.set(device.id, device);
  return { ...device, warnings: deviceWarnings(device.ident) };
}
