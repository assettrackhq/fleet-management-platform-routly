import type { Device, PrismaClient, TelemetryProvider } from '@prisma/client';
import { isSecretStorageConfigured } from '../../lib/crypto/secretBox.js';
import {
  badRequest,
  conflict,
  serviceUnavailable,
  validationError,
} from '../../utils/httpErrors.js';
import {
  checkSecretKeys,
  defaultProperties,
  mergeProperties,
  type PropertyDef,
  parsePropertySchema,
} from './propertySchema.js';

/** The fields a device create or update may carry; absent means unchanged. */
export interface DeviceWrite {
  deviceTypeId?: string | null;
  ident?: string | null;
  phone?: string | null;
  provider?: TelemetryProvider | null;
  providerDeviceId?: string | null;
  installedAt?: Date | null;
  vehicleId?: string | null;
  properties?: Record<string, unknown>;
  secrets?: Record<string, string | null>;
}

/** `sent` when the request carried the field, the current value when it did not. */
function pick<T>(sent: T | undefined, current: T): T {
  return sent === undefined ? current : sent;
}

type Columns = Pick<
  Device,
  'deviceTypeId' | 'ident' | 'phone' | 'provider' | 'providerDeviceId' | 'installedAt'
> & { vehicleId: string | null };

/** The device's columns after this write, before anything is saved. */
export function nextColumns(body: DeviceWrite, existing: Columns | null) {
  return {
    deviceTypeId: pick(body.deviceTypeId, existing?.deviceTypeId ?? null),
    ident: pick(body.ident, existing?.ident ?? null),
    phone: pick(body.phone, existing?.phone ?? null),
    provider: pick(body.provider, existing?.provider ?? null),
    providerDeviceId: pick(body.providerDeviceId, existing?.providerDeviceId ?? null),
    installedAt: pick(body.installedAt, existing?.installedAt ?? null),
    vehicleId: pick(body.vehicleId, existing?.vehicleId ?? null),
  };
}

async function typeSchema(prisma: PrismaClient, deviceTypeId: string | null) {
  if (!deviceTypeId) return [];
  const type = await prisma.deviceType.findUnique({ where: { id: deviceTypeId } });
  if (!type) badRequest('Device type not found');
  return parsePropertySchema(type.propertySchema);
}

/**
 * The properties a write leaves the device with, checked against its type.
 * A new type starts from that type's defaults and nothing else: no value
 * travels from the old type to the new. A required property is enforced
 * only when properties are sent, so choosing a type is never refused for
 * values nobody has had a chance to fill.
 */
export async function resolveProperties(
  prisma: PrismaClient,
  body: DeviceWrite,
  existing: Device | null,
  deviceTypeId: string | null
): Promise<{ defs: PropertyDef[]; properties: Record<string, unknown>; typeChanged: boolean }> {
  const defs = await typeSchema(prisma, deviceTypeId);
  const typeChanged = !existing || deviceTypeId !== existing.deviceTypeId;
  const base = typeChanged
    ? defaultProperties(defs)
    : ((existing.properties ?? {}) as Record<string, unknown>);

  if (!body.properties) return { defs, properties: base, typeChanged };
  const { properties, errors } = mergeProperties(defs, base, body.properties);
  if (errors.length) validationError('Device properties do not fit the device type', errors);
  return { defs, properties, typeChanged };
}

/** Refuses secrets the type does not have, and any secret when there is no key to seal it with. */
export function assertSecretsWritable(defs: PropertyDef[], secrets: DeviceWrite['secrets']): void {
  if (!secrets) return;
  const errors = checkSecretKeys(defs, Object.keys(secrets));
  if (errors.length) validationError('Unknown device secret', errors);
  if (Object.values(secrets).some(Boolean) && !isSecretStorageConfigured()) {
    serviceUnavailable('SECRETS_MASTER_KEY is not configured, so the secret cannot be stored');
  }
}

/** Refuses another tenant, an occupied vehicle or a duplicate tracker identity. */
export async function assertPlacementFree(
  prisma: PrismaClient,
  organizationId: string,
  existing: Device | null,
  next: ReturnType<typeof nextColumns>
): Promise<void> {
  const deviceId = existing?.id ?? null;
  if (next.vehicleId) {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: next.vehicleId, organizationId },
      select: { deviceAssignments: { where: { endedAt: null }, select: { deviceId: true } } },
    });
    if (!vehicle) badRequest('Vehicle not found');
    if (vehicle.deviceAssignments.some((row) => row.deviceId !== deviceId)) {
      conflict('That vehicle already has a device installed');
    }
  }

  const otherDevice = deviceId ? { id: { not: deviceId } } : {};
  for (const field of ['ident', 'providerDeviceId'] as const) {
    const value = next[field];
    if (!value) continue;
    const device = await prisma.device.findFirst({
      where: { [field]: value, ...otherDevice },
      select: { id: true },
    });
    if (device) conflict(`Another device already uses this ${field}`);
  }
}
