import type { Device, DeviceType } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { isAdminOrAbove, isManagerOrAbove } from '../../plugins/tenant.js';
import { parsePropertySchema } from '../../services/devices/propertySchema.js';
import { openDeviceSecret } from '../../services/devices/secrets.js';

type DeviceRow = Omit<
  Device,
  | 'partnerId'
  | 'channelId'
  | 'name'
  | 'deviceTypeName'
  | 'configuration'
  | 'syncedAt'
  | 'allocatedAt'
> & {
  vehicleId: string | null;
  deviceType: DeviceType | null;
  secrets?: { deviceId: string; key: string; ciphertext: string; updatedAt: Date }[];
};

export function presentDeviceType(type: DeviceType) {
  return {
    ...type,
    propertySchema: parsePropertySchema(type.propertySchema),
    parameterHints: Array.isArray(type.parameterHints) ? type.parameterHints : [],
    sensorTemplate: Array.isArray(type.sensorTemplate) ? type.sensorTemplate : [],
  };
}

/** A device as the caller may see it: the SIM for managers, which secrets are set for admins. */
export function presentDevice(device: DeviceRow, request: FastifyRequest) {
  const { secrets, deviceType, ...row } = device;
  const {
    partnerId: _partnerId,
    channelId: _channelId,
    name: _name,
    deviceTypeName: _deviceTypeName,
    configuration: _configuration,
    syncedAt: _syncedAt,
    allocatedAt: _allocatedAt,
    ...own
  } = row as typeof row & Record<string, unknown>;
  // Only what the type's schema lists today: a property dropped from the
  // type stays in the row but is no longer the device's.
  const keys = new Set(
    parsePropertySchema(deviceType?.propertySchema)
      .filter((def) => def.type !== 'secret')
      .map((def) => def.key)
  );
  const stored = (row.properties ?? {}) as Record<string, unknown>;
  return {
    ...own,
    properties: Object.fromEntries(Object.entries(stored).filter(([key]) => keys.has(key))),
    phone: isManagerOrAbove(request) ? row.phone : null,
    deviceType: deviceType ? presentDeviceType(deviceType) : null,
    secrets: isAdminOrAbove(request)
      ? (secrets ?? [])
          .filter((secret) => openDeviceSecret(secret, request.log) !== null)
          .map(({ key, updatedAt }) => ({ key, updatedAt }))
      : [],
  };
}
