import type { PrismaClient } from '@prisma/client';
import { assignDevice } from '../../src/services/devices/assignments.js';
import type { DEMO_FLEET_DRIVERS, DEMO_FLEET_VEHICLES } from './organizations.js';
import { DEMO_FLEET_GROUPS } from './organizations.js';

interface Vehicle {
  id: string;
  organizationId: string;
  driverId: string | null;
  fuelTankVolume: number | null;
  speedLimit: number;
}
interface Driver {
  id: string;
}
interface Group {
  id: string;
}

export async function createGroups(prisma: PrismaClient, orgId: string): Promise<Group[]> {
  return Promise.all(
    DEMO_FLEET_GROUPS.map((g) =>
      prisma.group.create({
        data: { name: g.name, description: g.description, organizationId: orgId },
      })
    )
  );
}

export async function createDrivers(
  prisma: PrismaClient,
  driverData: typeof DEMO_FLEET_DRIVERS,
  orgId: string
): Promise<Driver[]> {
  return Promise.all(
    driverData.map((d, i) =>
      prisma.driver.create({
        data: {
          name: d.name,
          phone: d.phone,
          email: d.email,
          licenseNumber: `LIC${String(i + 1).padStart(6, '0')}`,
          licenseExpiry: new Date(2026 + Math.floor(i / 4), (i * 3) % 12, 15),
          organizationId: orgId,
        },
      })
    )
  );
}

export async function createVehicles(
  prisma: PrismaClient,
  vehicleData: typeof DEMO_FLEET_VEHICLES,
  orgId: string,
  drivers: Driver[],
  groups: Group[],
  deviceIdOffset: number = 0
): Promise<Vehicle[]> {
  return Promise.all(
    vehicleData.map(async (v, i) => {
      const groupIndex =
        groups.length > 0 ? (i < 10 ? 0 : i < 15 ? 1 : 2) % groups.length : undefined;
      const driverIndex = drivers.length > 0 ? i % drivers.length : undefined;
      // Both are strings in the schema, and both matter: telemetry is joined on
      // `ident`, so a vehicle seeded without one can never show a position.
      const deviceId = String(1001 + deviceIdOffset + i);
      const vehicle = await prisma.vehicle.create({
        data: {
          name: v.name,
          plateNumber: v.plate,
          brand: v.brand,
          model: v.model,
          year: 2020 + (i % 5),
          color: v.color,
          groupId: groupIndex !== undefined ? groups[groupIndex].id : null,
          fuelTankVolume: v.tank,
          speedLimit: v.tank > 100 ? 90 : 110,
          organizationId: orgId,
        },
      });
      // One driver drives one vehicle at a time, so only as many vehicles as drivers get one.
      if (driverIndex !== undefined && i < drivers.length) {
        await prisma.driverAssignment.create({
          data: {
            organizationId: orgId,
            vehicleId: vehicle.id,
            driverId: drivers[driverIndex].id,
            beganAt: new Date(),
            source: 'MANUAL',
          },
        });
      }
      const device = await prisma.device.create({
        data: { organizationId: orgId, providerDeviceId: deviceId, ident: deviceId },
        select: { id: true },
      });
      await assignDevice(prisma, {
        organizationId: orgId,
        deviceId: device.id,
        vehicleId: vehicle.id,
      });
      // The trip driver the events seed credits; only the first few also hold an assignment.
      return { ...vehicle, driverId: driverIndex !== undefined ? drivers[driverIndex].id : null };
    })
  );
}
