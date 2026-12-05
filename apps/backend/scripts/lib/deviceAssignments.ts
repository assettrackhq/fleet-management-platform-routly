import type { Prisma } from '@prisma/client';

type Db = Pick<Prisma.TransactionClient, 'deviceAssignment'>;

/** The first install of a tracker in a vehicle owns all history before it. */
const EPOCH = new Date(0);

/**
 * Puts a device in a vehicle from now on: whatever the device was feeding and
 * whatever fed the vehicle ends at the same instant, then the new row opens.
 * Both updates and the insert are single statements, and the two exclusion
 * constraints make an overlap fail in the database rather than here.
 *
 * The very first assignment of a pair that has never been assigned begins at
 * the epoch, so a vehicle created with its tracker reads the history that
 * tracker already holds. A device handed over from a pool starts at `at`,
 * which keeps the previous owner's history out of the new one's reads.
 */
export async function assignDevice(
  db: Db,
  input: { organizationId: string; deviceId: string; vehicleId: string; at?: Date; fresh?: boolean }
): Promise<void> {
  const { organizationId, deviceId, vehicleId } = input;
  const at = input.at ?? new Date();
  const open = { endedAt: null, OR: [{ deviceId }, { vehicleId }] };
  const current = await db.deviceAssignment.findMany({
    where: { endedAt: null, OR: [{ deviceId }, { vehicleId }] },
    select: { id: true, deviceId: true, vehicleId: true },
  });
  // Already in place: nothing to close, nothing to open.
  if (current.some((row) => row.deviceId === deviceId && row.vehicleId === vehicleId)) return;

  const seen = await db.deviceAssignment.count({ where: { OR: [{ deviceId }, { vehicleId }] } });
  await db.deviceAssignment.updateMany({ where: open, data: { endedAt: at } });
  await db.deviceAssignment.create({
    data: {
      organizationId,
      deviceId,
      vehicleId,
      beganAt: input.fresh || seen > 0 ? at : EPOCH,
    },
  });
}

/** Ends the device's open assignment; the vehicle keeps its history and has no tracker. */
export function unassignDevice(db: Db, where: { deviceId?: string; vehicleId?: string }) {
  return db.deviceAssignment.updateMany({
    where: { ...where, endedAt: null },
    data: { endedAt: new Date() },
  });
}

/** Registers a tracker by ident for an organisation and puts it in the vehicle. */
export async function attachNewDevice(
  db: Pick<Prisma.TransactionClient, 'device' | 'deviceAssignment'>,
  input: { organizationId: string; vehicleId: string; ident: string }
): Promise<void> {
  const device = await db.device.create({
    data: { ident: input.ident, organizationId: input.organizationId },
    select: { id: true },
  });
  await assignDevice(db, { ...input, deviceId: device.id });
}

/** Gives the vehicle's current device this ident, or registers a device with it when there is none. */
export async function setVehicleIdent(
  db: Pick<Prisma.TransactionClient, 'device' | 'deviceAssignment'>,
  input: { organizationId: string; vehicleId: string; ident: string }
): Promise<void> {
  const current = await db.deviceAssignment.findFirst({
    where: { vehicleId: input.vehicleId, endedAt: null },
    select: { deviceId: true },
  });
  if (current) {
    await db.device.update({ where: { id: current.deviceId }, data: { ident: input.ident } });
  } else {
    await attachNewDevice(db, input);
  }
}
