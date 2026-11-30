import type { Prisma } from '@prisma/client';
import type { CreateDriver, DriversQueryParams, UpdateDriver } from '@routly/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { notFound } from '../../utils/httpErrors.js';

export { listAssignments } from './storeAssignments.js';

const DETAIL_VEHICLES = { id: true, name: true, plateNumber: true, archivedAt: true } as const;
const LIST_VEHICLES = { ...DETAIL_VEHICLES, brand: true, model: true } as const;

/** A driver outside the caller's organisation reads as missing. */
async function findOwnedDriver(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  id: string
) {
  const driver = await fastify.prisma.driver.findUnique({ where: { id } });
  if (!driver || (organizationId && driver.organizationId !== organizationId)) {
    notFound('Driver not found');
  }
  return driver;
}

export async function deactivateDriver(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  id: string
): Promise<void> {
  await findOwnedDriver(fastify, organizationId, id);
  await fastify.prisma.driver.update({ where: { id }, data: { archivedAt: new Date() } });
}

export async function updateDriver(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  id: string,
  data: UpdateDriver
) {
  await findOwnedDriver(fastify, organizationId, id);

  const updateData: Prisma.DriverUpdateInput = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.email !== undefined) updateData.email = data.email || null;
  if (data.licenseNumber !== undefined) updateData.licenseNumber = data.licenseNumber;
  if (data.licenseExpiry !== undefined) updateData.licenseExpiry = data.licenseExpiry;
  if (data.driverKey !== undefined) updateData.driverKey = data.driverKey;
  if (data.iButtonId !== undefined) updateData.iButtonId = data.iButtonId;

  return fastify.prisma.driver.update({ where: { id }, data: updateData });
}

export function createDriver(fastify: FastifyInstance, organizationId: string, data: CreateDriver) {
  return fastify.prisma.driver.create({
    data: {
      name: data.name,
      phone: data.phone ?? null,
      email: data.email || null,
      licenseNumber: data.licenseNumber ?? null,
      licenseExpiry: data.licenseExpiry ?? null,
      driverKey: data.driverKey ?? null,
      iButtonId: data.iButtonId ?? null,
      organization: { connect: { id: organizationId } },
    },
  });
}

/** Grant-restricted USERs only see drivers attached to a vehicle in their accessible set. */
export async function listDriversPage(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  query: DriversQueryParams
) {
  const { page, limit, search, isActive, hasDriverKey } = query;
  const where: Prisma.DriverWhereInput = { organizationId };

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { licenseNumber: { contains: search, mode: 'insensitive' } },
      { driverKey: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (isActive !== undefined) where.archivedAt = isActive ? null : { not: null };
  if (hasDriverKey !== undefined) where.driverKey = hasDriverKey ? { not: null } : null;

  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (accessibleIds !== null) {
    where.assignments = { some: { endedAt: null, vehicleId: { in: accessibleIds } } };
  }

  const total = await fastify.prisma.driver.count({ where });
  const drivers = await fastify.prisma.driver.findMany({
    where,
    include: { _count: { select: { assignments: { where: { endedAt: null } } } } },
    orderBy: { name: 'asc' },
    skip: (page - 1) * limit,
    take: limit,
  });
  return { drivers, total };
}

/** The vehicles a driver is driving now: the open assignments', by name. */
function drivenVehicles<V extends { name: string }>(assignments: Array<{ Vehicle: V }>): V[] {
  return assignments.map((a) => a.Vehicle).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Grant-restricted USERs only see accessible vehicles, and the driver is
 * hidden entirely when none of their vehicles are accessible.
 */
async function restrictVehicles<V extends { id: string }>(
  fastify: FastifyInstance,
  request: FastifyRequest,
  vehicles: V[]
): Promise<V[]> {
  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (accessibleIds === null) return vehicles;
  const allowed = new Set(accessibleIds);
  const visible = vehicles.filter((v) => allowed.has(v.id));
  if (visible.length === 0) notFound('Driver not found');
  return visible;
}

export async function getDriverWithVehicles(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string | undefined,
  id: string
) {
  const driver = await fastify.prisma.driver.findUnique({
    where: { id },
    include: {
      assignments: { where: { endedAt: null }, select: { Vehicle: { select: DETAIL_VEHICLES } } },
    },
  });
  if (!driver || (organizationId && driver.organizationId !== organizationId)) {
    notFound('Driver not found');
  }
  const vehicles = await restrictVehicles(fastify, request, drivenVehicles(driver.assignments));
  return { driver, vehicles };
}

export async function listDriverVehicles(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string | undefined,
  id: string
) {
  const driver = await fastify.prisma.driver.findUnique({
    where: { id },
    include: {
      assignments: { where: { endedAt: null }, select: { Vehicle: { select: LIST_VEHICLES } } },
    },
  });
  if (!driver || (organizationId && driver.organizationId !== organizationId)) {
    notFound('Driver not found');
  }
  return restrictVehicles(fastify, request, drivenVehicles(driver.assignments));
}
