import type { FastifyInstance } from 'fastify';

/**
 * The documents a watch run is about: vehicle insurance and inspection,
 * driver licences, each expiring within the horizon or already expired.
 */

export interface DueDocument {
  /** `<kind>:<vehicle or driver id>` — what the dedupe and the alert name. */
  key: string;
  label: string;
  vehicleId: string | null;
  /** The vehicle's group, for who may see a vehicle document. */
  groupId: string | null;
  vehicleName: string;
  driverId: string | null;
  driverName: string | null;
  organizationId: string;
  expiry: Date;
  expired: boolean;
}

export type DocumentAlertType = 'DOCUMENT_EXPIRING' | 'DOCUMENT_EXPIRED';

export function alertTypeOf(doc: DueDocument): DocumentAlertType {
  return doc.expired ? 'DOCUMENT_EXPIRED' : 'DOCUMENT_EXPIRING';
}

export async function dueDocuments(
  fastify: FastifyInstance,
  now: Date,
  horizon: Date
): Promise<DueDocument[]> {
  const [vehicles, drivers] = await Promise.all([
    fastify.prisma.vehicle.findMany({
      where: {
        archivedAt: null,
        OR: [{ insuranceExpiry: { lte: horizon } }, { inspectionExpiry: { lte: horizon } }],
      },
      select: {
        id: true,
        name: true,
        plateNumber: true,
        groupId: true,
        organizationId: true,
        insuranceExpiry: true,
        inspectionExpiry: true,
      },
    }),
    fastify.prisma.driver.findMany({
      where: { archivedAt: null, licenseExpiry: { lte: horizon } },
      select: { id: true, name: true, organizationId: true, licenseExpiry: true },
    }),
  ]);

  const due: DueDocument[] = [];
  for (const vehicle of vehicles) {
    const name = vehicle.name || vehicle.plateNumber;
    const papers = [
      { kind: 'vehicle-insurance', what: 'insurance', expiry: vehicle.insuranceExpiry },
      { kind: 'vehicle-inspection', what: 'inspection', expiry: vehicle.inspectionExpiry },
    ];
    for (const { kind, what, expiry } of papers) {
      // The query let the vehicle in because one of its dates is near; the
      // other may be a year out and is not news yet.
      if (!expiry || expiry > horizon) continue;
      due.push({
        key: `${kind}:${vehicle.id}`,
        label: `${what} for ${name}`,
        vehicleId: vehicle.id,
        groupId: vehicle.groupId,
        vehicleName: name,
        driverId: null,
        driverName: null,
        organizationId: vehicle.organizationId,
        expiry,
        expired: expiry < now,
      });
    }
  }
  for (const driver of drivers) {
    if (!driver.licenseExpiry) continue;
    due.push({
      key: `driver-license:${driver.id}`,
      label: `${driver.name}'s driving licence`,
      vehicleId: null,
      groupId: null,
      vehicleName: driver.name,
      driverId: driver.id,
      driverName: driver.name,
      organizationId: driver.organizationId,
      expiry: driver.licenseExpiry,
      expired: driver.licenseExpiry < now,
    });
  }
  return due;
}
