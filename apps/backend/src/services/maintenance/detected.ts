import type { PrismaClient } from '@prisma/client';

export interface DetectedEvent {
  id: string;
  vehicleId: string;
  timestamp: Date;
  lat?: number | null;
  lon?: number | null;
  data?: Record<string, unknown>;
}

/**
 * A maintenance record for each event of a Maintenance-domain type (#116):
 * "check engine on", "coolant above 110", a fault code a device reported.
 *
 * The record is DETECTED, dated to the event, named for the type, and stays so
 * until somebody completes it — a signal that clears has not repaired the van.
 * `sourceEventId` is unique, so an event that arrives twice writes one record.
 * A type is the organisation's own or a system one; another organisation's
 * type never matches the vehicle's organisation. Returns how many were written.
 */
export async function recordDetectedMaintenance(
  prisma: PrismaClient,
  events: DetectedEvent[]
): Promise<number> {
  const typeIds = new Set<string>();
  for (const event of events) {
    const id = event.data?.eventTypeId;
    if (typeof id === 'string') typeIds.add(id);
  }
  if (typeIds.size === 0) return 0;

  const types = new Map(
    (
      await prisma.eventTypeConfig.findMany({
        where: { id: { in: [...typeIds] }, domain: 'MAINTENANCE' },
        select: { id: true, name: true, organizationId: true },
      })
    ).map((type) => [type.id, type])
  );
  if (types.size === 0) return 0;

  const wanted = events.filter((event) => types.has(String(event.data?.eventTypeId)));
  const vehicles = new Map(
    (
      await prisma.vehicle.findMany({
        where: { id: { in: [...new Set(wanted.map((event) => event.vehicleId))] } },
        select: { id: true, organizationId: true },
      })
    ).map((vehicle) => [vehicle.id, vehicle.organizationId])
  );

  const rows = wanted.flatMap((event) => {
    const type = types.get(String(event.data?.eventTypeId));
    const organizationId = vehicles.get(event.vehicleId);
    if (!type || !organizationId) return [];
    if (type.organizationId !== null && type.organizationId !== organizationId) return [];
    return [
      {
        organizationId,
        vehicleId: event.vehicleId,
        name: typeof event.data?.label === 'string' ? event.data.label : type.name,
        ...(typeof event.data?.description === 'string' ? { notes: event.data.description } : {}),
        status: 'DETECTED' as const,
        performedAt: event.timestamp,
        sourceEventId: event.id,
      },
    ];
  });
  if (rows.length === 0) return 0;

  const { count } = await prisma.maintenanceRecord.createMany({ data: rows, skipDuplicates: true });
  return count;
}
