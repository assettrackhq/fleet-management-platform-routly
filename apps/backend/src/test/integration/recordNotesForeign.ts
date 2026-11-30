import type { PrismaClient } from '@prisma/client';
import { tripRows } from '../tripRows.js';

export interface ForeignRows {
  foreignVehicleId: string;
  foreignDriverId: string;
  foreignActivityId: string;
  foreignEventId: string;
  foreignMaintenanceId: string;
  foreignTripId: string;
}

/** The other organisation's vehicle, driver, activity, event, maintenance record and trip. */
export async function seedForeignRows(
  prisma: PrismaClient,
  otherOrgId: string
): Promise<ForeignRows> {
  const foreignVehicle = await prisma.vehicle.create({
    data: { name: 'Foreign truck', plateNumber: 'FT-1', organizationId: otherOrgId },
  });
  const foreignVehicleId = foreignVehicle.id;
  const foreignDriver = await prisma.driver.create({
    data: { name: 'Foreign Nora', organizationId: otherOrgId },
  });
  const foreignDriverId = foreignDriver.id;
  const foreignActivity = await prisma.activity.create({
    data: {
      organizationId: foreignVehicle.organizationId,
      vehicleId: foreignVehicle.id,
      // Not a trip: a trip's activity is the trip's own, written with it.
      type: 'speeding',
      begin: new Date('2026-10-06T06:00:00Z'),
    },
  });
  const foreignActivityId = foreignActivity.id;
  const foreignEvent = await prisma.event.create({
    data: {
      organizationId: foreignVehicle.organizationId,
      vehicleId: foreignVehicle.id,
      type: 'FUEL_FILL',
      timestamp: new Date('2026-10-06T07:00:00Z'),
    },
  });
  const foreignEventId = foreignEvent.id;
  const foreignMaintenance = await prisma.maintenanceRecord.create({
    data: {
      organizationId: otherOrgId,
      vehicleId: foreignVehicle.id,
      name: 'Foreign oil change',
      performedAt: new Date('2026-10-06T09:00:00Z'),
    },
  });
  const foreignMaintenanceId = foreignMaintenance.id;

  const foreignTrip = await tripRows(prisma).create({
    data: {
      organizationId: foreignVehicle.organizationId,
      vehicleId: foreignVehicle.id,
      startTime: new Date('2026-10-06T06:00:00Z'),
      endTime: new Date('2026-10-06T08:00:00Z'),
      distance: 10,
      duration: 600,
      maxSpeed: 50,
      avgSpeed: 40,
    },
  });
  const foreignTripId = foreignTrip.id;
  return {
    foreignVehicleId,
    foreignDriverId,
    foreignActivityId,
    foreignEventId,
    foreignMaintenanceId,
    foreignTripId,
  };
}

/** Removes everything the fixture wrote for both organisations. */
export async function deleteRecordNotesData(prisma: PrismaClient, orgIds: string[]) {
  await prisma.recordNote.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.auditLog.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.maintenanceRecord.deleteMany({
    where: { organizationId: { in: orgIds } },
  });
  await prisma.event.deleteMany({
    where: { Vehicle: { organizationId: { in: orgIds } } },
  });
  await prisma.activity.deleteMany({
    where: { Vehicle: { organizationId: { in: orgIds } } },
  });
  await tripRows(prisma).deleteMany({
    where: { Vehicle: { organizationId: { in: orgIds } } },
  });
  await prisma.vehicle.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.driver.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.user.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
}
