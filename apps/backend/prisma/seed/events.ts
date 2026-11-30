import type { PrismaClient } from '@prisma/client';
import { createTrip } from '../../src/services/trip-detection/tripActivity.js';

interface Vehicle {
  id: string;
  organizationId: string;
  driverId: string | null;
  fuelTankVolume: number | null;
  speedLimit: number;
}

const DEMO_EVENTS_SEED = 20260808;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function createEventsForVehicles(
  prisma: PrismaClient,
  vehicles: Vehicle[],
  seed: number = DEMO_EVENTS_SEED
): Promise<{ eventCount: number; tripCount: number }> {
  const rand = mulberry32(seed);
  const now = new Date();
  let eventCount = 0;
  let tripCount = 0;

  for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
    const day = new Date(now);
    day.setDate(day.getDate() - dayOffset);
    day.setHours(0, 0, 0, 0);

    for (const vehicle of vehicles) {
      const tripsToday = Math.floor(rand() * 5) + 2;
      let currentHour = 6 + Math.floor(rand() * 2);

      for (let tripNum = 0; tripNum < tripsToday; tripNum++) {
        const tripDuration = Math.floor(rand() * 180) + 30;
        const tripDistance = Math.floor(rand() * 150) + 20;
        const maxSpeed = Math.floor(rand() * 40) + 70;
        const avgSpeed = Math.floor(maxSpeed * 0.6);

        const startTime = new Date(day);
        startTime.setHours(currentHour, Math.floor(rand() * 60));
        const endTime = new Date(startTime);
        endTime.setMinutes(endTime.getMinutes() + tripDuration);

        const baseLat = 55.5 + rand() * 0.5;
        const baseLon = 37.3 + rand() * 0.5;
        const endLat = baseLat + (rand() - 0.5) * 0.2;
        const endLon = baseLon + (rand() - 0.5) * 0.2;

        // The trip itself; no event rows stand for it.
        const fuelUsed = Math.round(
          tripDistance * ((vehicle.fuelTankVolume ?? 100) > 100 ? 0.35 : 0.1)
        );
        await createTrip(prisma, {
          organizationId: vehicle.organizationId,
          vehicleId: vehicle.id,
          startTime,
          endTime,
          distance: tripDistance,
          duration: tripDuration * 60,
          maxSpeed,
          avgSpeed,
          fuelUsed,
          startLat: baseLat,
          startLon: baseLon,
          endLat,
          endLon,
          driverId: vehicle.driverId,
        });
        tripCount++;

        // Random speeding events (30% chance)
        if (rand() < 0.3) {
          const speedingTime = new Date(startTime);
          speedingTime.setMinutes(speedingTime.getMinutes() + Math.floor(tripDuration / 2));
          const speedingSpeed = maxSpeed + Math.floor(rand() * 20);
          await prisma.event.create({
            data: {
              organizationId: vehicle.organizationId,
              vehicleId: vehicle.id,
              type: 'SPEEDING_START',
              timestamp: speedingTime,
              lat: baseLat + rand() * 0.1,
              lon: baseLon + rand() * 0.1,
              data: {
                speed: speedingSpeed,
                threshold: vehicle.speedLimit,
                excessSpeed: speedingSpeed - vehicle.speedLimit,
              },
            },
          });
          eventCount++;
        }

        currentHour = endTime.getHours() + 1;
        if (currentHour >= 20) break;
      }
    }
  }

  return { eventCount, tripCount };
}
