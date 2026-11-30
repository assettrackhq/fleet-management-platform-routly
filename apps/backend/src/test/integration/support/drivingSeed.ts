import type { PrismaClient } from '@prisma/client';
import { tripRows } from '../../tripRows.js';

const T = (iso: string) => new Date(iso);

export interface DrivingSeed {
  orgId: string;
  adminId: string;
  userId: string;
  v1: string;
  v2: string;
  tripId: string;
  borisId: string;
}

/**
 * Driving Score API over hand-written Activity rows (no engine involved).
 *
 * Anna drives 100 km with two violations — speeding w=3 over 20 km (cost 60)
 * and a GPS harsh-braking point w=2 (cost 0.2) — so D=100, cost=60.2,
 * score=round(100×39.8/100)=40, poor. Boris drives 50 clean km → 100,
 * excellent, plus a still-open trip that must not count as mileage (E13).
 */
export async function seedDriving(prisma: PrismaClient, part: string): Promise<DrivingSeed> {
  const slug = `test-driving-${part}`;
  const org = await prisma.organization.upsert({
    where: { slug },
    update: {},
    create: { name: 'Driving', slug },
  });
  const orgId = org.id;

  const admin = await prisma.user.upsert({
    where: { email: `driving-${part}-admin@integration.com` },
    update: { organizationId: orgId, role: 'ADMIN' },
    create: {
      email: `driving-${part}-admin@integration.com`,
      name: 'Admin',
      role: 'ADMIN',
      organizationId: orgId,
    },
  });
  const adminId = admin.id;
  const user = await prisma.user.upsert({
    where: { email: `driving-${part}-user@integration.com` },
    update: { organizationId: orgId, role: 'USER' },
    create: {
      email: `driving-${part}-user@integration.com`,
      name: 'User',
      role: 'USER',
      organizationId: orgId,
    },
  });
  const userId = user.id;

  const [veh1, veh2] = await Promise.all([
    prisma.vehicle.create({
      data: { name: 'Truck 1', plateNumber: `DR-${part}-1`, organizationId: orgId },
    }),
    prisma.vehicle.create({
      data: { name: 'Truck 2', plateNumber: `DR-${part}-2`, organizationId: orgId },
    }),
  ]);
  const v1 = veh1.id;
  const v2 = veh2.id;

  const [anna, boris] = await Promise.all([
    prisma.driver.create({ data: { name: 'Anna', organizationId: orgId } }),
    prisma.driver.create({ data: { name: 'Boris', organizationId: orgId } }),
  ]);
  const borisId = boris.id;

  await tripRows(prisma).create({
    data: {
      organizationId: orgId,
      vehicleId: v1,
      driverId: anna.id,
      startTime: T('2026-03-01T10:00:00Z'),
      endTime: T('2026-03-01T11:00:00Z'),
      distance: 100,
      duration: 3600,
      maxSpeed: 115,
      avgSpeed: 60,
      tripType: 'BUSINESS',
    },
  });
  const scoredTrip = await tripRows(prisma).findFirst({ where: { vehicleId: v1 } });
  const tripId = scoredTrip!.id;
  await prisma.activity.createMany({
    data: [
      // v1's 10:00 trip is the one written above: a trip is its own activity.
      {
        organizationId: orgId,
        vehicleId: v1,
        driverId: anna.id,
        type: 'speeding',
        severity: 'HIGH',
        begin: T('2026-03-01T10:30:00Z'),
        end: T('2026-03-01T10:35:00Z'),
        metrics: {
          distance: 20,
          duration: 300,
          tier: 2,
          weight: 3,
          value: 25,
          startLat: 55.751,
          startLon: 37.618,
          endLat: 55.755,
          endLon: 37.62,
          maxSpeed: 115,
        },
      },
      {
        organizationId: orgId,
        vehicleId: v1,
        driverId: anna.id,
        type: 'harsh-braking',
        severity: 'MEDIUM',
        begin: T('2026-03-01T10:40:00Z'),
        end: T('2026-03-01T10:40:00Z'),
        metrics: {
          distance: 0,
          duration: 0,
          tier: 1,
          weight: 2,
          value: 1.2,
          source: 'gps',
          startLat: 55.752,
          startLon: 37.619,
        },
      },
      // Closed before scoring was switched on: no weight, so not a
      // violation anywhere — not in the counts, the feed, or on the map.
      {
        organizationId: orgId,
        vehicleId: v1,
        driverId: anna.id,
        type: 'speeding',
        severity: 'LOW',
        begin: T('2026-03-01T10:50:00Z'),
        end: T('2026-03-01T10:55:00Z'),
        metrics: { distance: 5, duration: 300, startLat: 55.9, startLon: 37.9 },
      },
      // A point with no coordinates: counted everywhere, pinned nowhere.
      {
        organizationId: orgId,
        vehicleId: v1,
        driverId: anna.id,
        type: 'harsh-acceleration',
        severity: 'MEDIUM',
        begin: T('2026-03-01T10:20:00Z'),
        end: T('2026-03-01T10:20:00Z'),
        metrics: { distance: 0, duration: 0, tier: 0, weight: 1, value: 0.6, source: 'gps' },
      },
      {
        organizationId: orgId,
        vehicleId: v2,
        driverId: boris.id,
        type: 'trip',
        severity: 'LOW',
        begin: T('2026-03-01T11:00:00Z'),
        end: T('2026-03-01T11:30:00Z'),
        metrics: { distance: 50, duration: 1800 },
      },
      // Still open at period end: not mileage (E13).
      {
        organizationId: orgId,
        vehicleId: v2,
        driverId: boris.id,
        type: 'trip',
        severity: 'LOW',
        begin: T('2026-03-01T12:00:00Z'),
        end: null,
        metrics: { distance: 7, duration: 400 },
      },
    ],
  });
  return { orgId, adminId, userId, v1, v2, tripId, borisId };
}
