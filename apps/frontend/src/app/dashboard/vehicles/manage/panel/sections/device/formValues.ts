import type { Device, DeviceInput, DevicePropertyDef } from '@/lib/api';
import { day } from '../../types';

/** The tracker's own password: always offered, whatever the type. */
export const PASSWORD_KEY = 'password';

/**
 * The Device section's form. Inputs hold text, so property values are kept
 * as the inputs show them and typed back on submit; a secret's field is
 * empty unless a new value is being typed.
 */
export interface DeviceFormValues {
  deviceTypeId: string;
  ident: string;
  phone: string;
  provider: NonNullable<DeviceInput['provider']> | '';
  providerDeviceId: string;
  installedAt: string;
  properties: Record<string, string | boolean>;
  secrets: Record<string, string>;
}

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));

/** A type's property values as the inputs show them, from stored values or defaults. */
export function propertyValues(
  defs: DevicePropertyDef[],
  stored: Record<string, unknown>
): DeviceFormValues['properties'] {
  const out: DeviceFormValues['properties'] = {};
  for (const def of defs) {
    if (def.type === 'secret') continue;
    const value = stored[def.key] ?? def.default;
    out[def.key] = def.type === 'boolean' ? value === true : text(value);
  }
  return out;
}

export function deviceFormValues(device: Device): DeviceFormValues {
  const defs = device.deviceType?.propertySchema ?? [];
  return {
    deviceTypeId: device.deviceTypeId ?? '',
    ident: device.ident ?? '',
    phone: device.phone ?? '',
    provider: device.provider ?? '',
    providerDeviceId: device.providerDeviceId ?? '',
    installedAt: day(device.installedAt),
    properties: propertyValues(defs, device.properties),
    secrets: {},
  };
}

function typed(def: DevicePropertyDef, value: string | boolean): unknown {
  if (def.type === 'boolean') return value === true;
  if (value === '') return null;
  // An unparseable number goes as typed, for the server to refuse by name.
  return def.type === 'number' && !Number.isNaN(Number(value)) ? Number(value) : value;
}

const COLUMNS = ['ident', 'phone', 'providerDeviceId'] as const;

/**
 * The PATCH for what the reader changed. A new type sends every property of
 * the new type, so the server checks the whole set; otherwise only the
 * properties touched. Secrets left empty are not sent: empty means unchanged.
 */
export function toDeviceInput(
  values: DeviceFormValues,
  dirty: Partial<Record<keyof DeviceFormValues, unknown>>,
  defs: DevicePropertyDef[]
): DeviceInput {
  const body: DeviceInput = {};
  const typeChanged = Boolean(dirty.deviceTypeId);
  if (typeChanged) body.deviceTypeId = values.deviceTypeId || null;
  for (const key of COLUMNS) if (dirty[key]) body[key] = values[key].trim() || null;
  if (dirty.provider) body.provider = values.provider || null;
  if (dirty.installedAt) body.installedAt = values.installedAt || null;

  const touched = (dirty.properties ?? {}) as Record<string, unknown>;
  const properties: Record<string, unknown> = {};
  for (const def of defs) {
    if (def.type === 'secret' || !(def.key in values.properties)) continue;
    if (typeChanged || touched[def.key])
      properties[def.key] = typed(def, values.properties[def.key] ?? '');
  }
  if (Object.keys(properties).length > 0 || typeChanged) body.properties = properties;

  const secrets = Object.fromEntries(Object.entries(values.secrets).filter(([, value]) => value));
  if (Object.keys(secrets).length > 0) body.secrets = secrets;
  return body;
}
