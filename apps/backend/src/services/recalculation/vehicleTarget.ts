import type { PrismaClient } from '@prisma/client';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';

/** The vehicle a recalculation would replace the data of, with its device's ident. */
export async function findRecalculationVehicle(
  prisma: PrismaClient,
  vehicleId: string,
  organizationId: string
) {
  const row = await prisma.vehicle.findFirst({
    where: { id: vehicleId, organizationId },
    select: { ...currentDeviceOf(deviceIdentitySelect.select), id: true, assetClass: true },
  });
  return row ? withDeviceIdentity(row) : null;
}
