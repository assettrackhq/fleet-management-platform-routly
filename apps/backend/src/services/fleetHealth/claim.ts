import type { PrismaClient } from '@prisma/client';
import { attachNewDevice } from '../../../scripts/lib/deviceAssignments.js';
import { placeholderFor } from '../../../scripts/lib/fleetPlaceholders.js';
import { conflict } from '../../utils/httpErrors.js';

const DEFAULT_SPEED_LIMIT_KMH = 90;

export async function claimReportingDevice(
  prisma: PrismaClient,
  organizationId: string,
  body: { ident: string; name?: string; plateNumber?: string }
) {
  const existing = await prisma.device.findUnique({ where: { ident: body.ident } });
  if (existing) {
    conflict('A vehicle already claims this device');
  }

  const placeholder = placeholderFor(body.ident);
  return prisma.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.create({
      data: {
        ...placeholder,
        ...(body.name ? { name: body.name } : {}),
        ...(body.plateNumber ? { plateNumber: body.plateNumber } : {}),
        organizationId,
        speedLimit: DEFAULT_SPEED_LIMIT_KMH,
        archivedAt: null,
      },
    });
    await attachNewDevice(tx, { organizationId, vehicleId: vehicle.id, ident: body.ident });
    return vehicle;
  });
}
