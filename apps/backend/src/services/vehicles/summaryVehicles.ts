import type { FastifyInstance } from 'fastify';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';

/** The vehicles a fleet summary counts: id, asset class and the tracker's ident. */
export function findSummaryVehicles(fastify: FastifyInstance, where: Record<string, unknown>) {
  return fastify.prisma.vehicle
    .findMany({
      where,
      select: { ...currentDeviceOf(deviceIdentitySelect.select), id: true, assetClass: true },
    })
    .then((rows) => rows.map(withDeviceIdentity));
}
