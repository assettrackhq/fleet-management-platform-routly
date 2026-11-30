import type { Prisma } from '@prisma/client';

/**
 * A tracker installed in the vehicle being created, as its first assignment:
 * `prisma.vehicle.create({ data: { ..., ...installed(orgId, { ident }) } })`.
 * Begins at the epoch, so the history the ident already holds belongs to it.
 */
export function installed(
  organizationId: string,
  device: Omit<Prisma.DeviceUncheckedCreateInput, 'organizationId'>
) {
  return {
    deviceAssignments: {
      create: {
        beganAt: new Date(0),
        organization: { connect: { id: organizationId } },
        device: { create: { ...device, organizationId } },
      },
    },
  };
}
