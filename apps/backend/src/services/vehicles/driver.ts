import type { FastifyInstance } from 'fastify';
import { currentDriverOf, withCurrentDriver } from '../drivers/currentDriver.js';

/** Tenant scope: a foreign driver must never be attached (cross-tenant leak). */
export function findDriverInOrganization(
  fastify: FastifyInstance,
  organizationId: string,
  driverId: string
) {
  return fastify.prisma.driver.findFirst({ where: { id: driverId, organizationId } });
}

/** The vehicle with its current driver, as the assign route answers. */
export async function findVehicleWithDriver(fastify: FastifyInstance, id: string) {
  const row = await fastify.prisma.vehicle.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      name: true,
      ...currentDriverOf({ id: true, name: true, phone: true, email: true }),
    },
  });
  return withCurrentDriver(row);
}
