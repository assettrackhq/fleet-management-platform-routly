import type { AssignmentSource, PrismaClient } from '@prisma/client';

export interface AssignmentChange {
  vehicleId: string;
  /** Null closes the open assignment without opening another. */
  driverId: string | null;
  at: Date;
  source?: AssignmentSource;
  driverKey?: string | null;
}

type Open = Awaited<ReturnType<DriverAssignmentService['current']>>[number];

/**
 * Keeps a vehicle's driver history as intervals.
 *
 * The open interval answers "who is driving this now", and the closed ones are
 * what makes a driver report about the past possible: a trip from last Tuesday
 * is attributed to whoever drove it then.
 *
 * Only a change writes: telemetry repeats the same key every few seconds, and
 * closing and reopening an identical assignment on each message would turn one
 * shift into a thousand rows. A driver drives one vehicle at a time, so a change
 * also closes the driver's open interval on another vehicle; the database's
 * exclusion constraints are the backstop, not the mechanism.
 */
export class DriverAssignmentService {
  constructor(private readonly prisma: PrismaClient) {}

  /** The open intervals of this vehicle and of this driver, in one query. */
  async current(vehicleId: string, driverId?: string | null) {
    return this.prisma.driverAssignment.findMany({
      where: {
        endedAt: null,
        OR: [{ vehicleId }, ...(driverId ? [{ driverId }] : [])],
      },
    });
  }

  async apply(change: AssignmentChange): Promise<void> {
    await this.applyAgainst(change, await this.current(change.vehicleId, change.driverId));
  }

  /**
   * The decision, given the intervals already in force.
   *
   * Split out so a batch can read every open interval in one query instead of
   * one per vehicle — and most changes stop here without writing at all.
   * Returns the intervals now in force for the vehicle and the driver.
   */
  private async applyAgainst(change: AssignmentChange, open: Open[]): Promise<Open[]> {
    const onVehicle = open.find((row) => row.vehicleId === change.vehicleId);
    const ofDriver = change.driverId
      ? open.find((row) => row.driverId === change.driverId && row.vehicleId !== change.vehicleId)
      : undefined;
    if ((onVehicle?.driverId ?? null) === change.driverId) return open;

    // A message older than the interval in force is a tracker catching up,
    // not a change. Applying it would open the new interval before the old one
    // closed and leave the two overlapping.
    if (onVehicle && change.at < onVehicle.beganAt) return open;
    if (ofDriver && change.at < ofDriver.beganAt) return open;

    // A manual assignment overrides a device key; a device key does not
    // override a manual one, or a dispatcher's correction would be undone by
    // the next message from a tracker still reading the old fob.
    const fromKey = (change.source ?? 'DEVICE_KEY') === 'DEVICE_KEY';
    if (fromKey && (onVehicle?.source === 'MANUAL' || ofDriver?.source === 'MANUAL')) return open;

    const closing = [onVehicle, ofDriver].flatMap((row) => (row ? [row.id] : []));
    const created = await this.prisma.$transaction(async (tx) => {
      if (closing.length > 0) {
        await tx.driverAssignment.updateMany({
          where: { id: { in: closing } },
          data: { endedAt: change.at },
        });
      }
      if (!change.driverId) return null;
      const { organizationId } = await tx.vehicle.findUniqueOrThrow({
        where: { id: change.vehicleId },
        select: { organizationId: true },
      });
      return tx.driverAssignment.create({
        data: {
          organizationId,
          vehicleId: change.vehicleId,
          driverId: change.driverId,
          beganAt: change.at,
          source: change.source ?? 'DEVICE_KEY',
          driverKey: change.driverKey ?? null,
        },
      });
    });
    return [...open.filter((row) => !closing.includes(row.id)), ...(created ? [created] : [])];
  }

  /**
   * Applies a batch.
   *
   * One query for every open interval of the vehicles and drivers involved,
   * then a write only where something actually changed. The set in force is
   * carried from change to change, so a driver who moved between two vehicles
   * in the same batch is closed on the first before the second opens.
   */
  async applyAll(changes: AssignmentChange[]): Promise<void> {
    if (changes.length === 0) return;

    const driverIds = [...new Set(changes.flatMap((c) => (c.driverId ? [c.driverId] : [])))];
    let open = await this.prisma.driverAssignment.findMany({
      where: {
        endedAt: null,
        OR: [
          { vehicleId: { in: [...new Set(changes.map((c) => c.vehicleId))] } },
          ...(driverIds.length > 0 ? [{ driverId: { in: driverIds } }] : []),
        ],
      },
    });
    for (const change of changes) open = await this.applyAgainst(change, open);
  }
}
