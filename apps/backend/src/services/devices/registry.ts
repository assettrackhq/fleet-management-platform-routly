import type { Device, Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { assignDevice, unassignDevice } from '../../../scripts/lib/deviceAssignments.js';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import type { PropertyDef } from './propertySchema.js';
import { PASSWORD_KEY, writeDeviceSecret } from './secrets.js';

/** The vehicle a device feeds now is its open assignment. */
const OPEN_ASSIGNMENT = { where: { endedAt: null }, take: 1, select: { vehicleId: true } } as const;

/** A device with the vehicle it feeds now as `vehicleId`, the shape the API has always had. */
export type PlacedDevice<T = Device> = T & { vehicleId: string | null };

function placed<T extends { assignments: Array<{ vehicleId: string }> }>(
  row: T
): PlacedDevice<Omit<T, 'assignments'>> {
  const { assignments, ...rest } = row;
  return { ...rest, vehicleId: assignments[0]?.vehicleId ?? null };
}

/** Only admins load ciphertext for authentication; responses contain metadata only. */
function deviceInclude(withSecrets: boolean) {
  return {
    deviceType: true,
    assignments: OPEN_ASSIGNMENT,
    secrets: withSecrets
      ? {
          select: { deviceId: true, key: true, ciphertext: true, updatedAt: true },
          orderBy: { key: 'asc' },
        }
      : false,
  } satisfies Prisma.DeviceInclude;
}

const inVehicle = (vehicleId: string | { in: string[] }): Prisma.DeviceWhereInput => ({
  assignments: { some: { vehicleId, endedAt: null } },
});

/**
 * The caller's vehicle grant as a device filter: nothing for an unrestricted
 * caller, otherwise only devices installed in an accessible vehicle. An
 * in-stock device stays hidden from a restricted caller — it belongs to no
 * vehicle they were granted.
 */
async function grantFilter(
  fastify: FastifyInstance,
  request: FastifyRequest
): Promise<Prisma.DeviceWhereInput> {
  const accessible = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  return accessible === null ? {} : inVehicle({ in: accessible });
}

export async function listDevices(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  query: { vehicleId?: string; inStock?: 'true' | 'false' },
  withSecrets: boolean
) {
  const and: Prisma.DeviceWhereInput[] = [await grantFilter(fastify, request)];
  if (query.vehicleId) and.push(inVehicle(query.vehicleId));
  else if (query.inStock) {
    and.push(
      query.inStock === 'true'
        ? { assignments: { none: { endedAt: null } } }
        : { assignments: { some: { endedAt: null } } }
    );
  }

  const rows = await fastify.prisma.device.findMany({
    where: { organizationId, AND: and },
    include: deviceInclude(withSecrets),
    orderBy: { createdAt: 'asc' },
  });
  return rows.map(placed);
}

/** Null when the device is not in the organization or outside the caller's vehicle grant. */
export async function findGrantedDevice(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  id: string,
  withSecrets: boolean
) {
  const row = await fastify.prisma.device.findFirst({
    where: { id, organizationId, ...(await grantFilter(fastify, request)) },
    include: deviceInclude(withSecrets),
  });
  return row ? placed(row) : null;
}

export async function findDeviceInOrganization(
  fastify: FastifyInstance,
  organizationId: string,
  id: string
): Promise<PlacedDevice | null> {
  const row = await fastify.prisma.device.findFirst({
    where: { id, organizationId },
    include: { assignments: OPEN_ASSIGNMENT },
  });
  return row ? placed(row) : null;
}

export interface DeviceSave {
  organizationId: string;
  existing: PlacedDevice | null;
  /** Columns of the device; where it sits is `vehicleId`, an assignment rather than a column. */
  data: Omit<Prisma.DeviceUncheckedCreateInput, 'organizationId'>;
  vehicleId: string | null;
  secrets: Record<string, string | null> | undefined;
  defs: PropertyDef[];
  typeChanged: boolean;
  withSecrets: boolean;
}

/** Saves tracker identity, attachment and sealed properties atomically. */
export function persistDevice(fastify: FastifyInstance, save: DeviceSave) {
  const { organizationId, existing, data, vehicleId, secrets, defs, typeChanged, withSecrets } =
    save;
  const keptSecrets = [PASSWORD_KEY, ...defs.filter((d) => d.type === 'secret').map((d) => d.key)];

  return fastify.prisma.$transaction(async (tx) => {
    const device = existing
      ? await tx.device.update({ where: { id: existing.id }, data })
      : await tx.device.create({ data: { ...data, organizationId } });
    if ((existing?.vehicleId ?? null) !== vehicleId) {
      if (vehicleId) await assignDevice(tx, { organizationId, deviceId: device.id, vehicleId });
      else await unassignDevice(tx, { deviceId: device.id });
    }
    // A new type's secrets are its own; the old type's go with it.
    if (existing && typeChanged) {
      await tx.deviceSecret.deleteMany({
        where: { deviceId: device.id, key: { notIn: keptSecrets } },
      });
    }
    for (const [key, value] of Object.entries(secrets ?? {})) {
      await writeDeviceSecret(tx, device.id, key, value);
    }
    const saved = await tx.device.findUniqueOrThrow({
      where: { id: device.id },
      include: deviceInclude(withSecrets),
    });
    return placed(saved);
  });
}
