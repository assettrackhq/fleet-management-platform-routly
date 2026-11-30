import type { PrismaClient } from '@prisma/client';

/**
 * System sensor mappings for the driving score (`apps/docs/docs/concepts/driving-score.md`).
 *
 * `harshEvent` (1 = acceleration, 2 = braking, 3 = cornering) and `harshValue`
 * (peak g) feed the harsh-* interval calculators. They read through the open
 * sensor definitions, so a fleet renames its own parameters without touching
 * any calculator — and a vehicle with no mapping never matches the selectors,
 * which is what keeps the device path from double-counting with GPS fallback.
 *
 * PROVISIONAL until the wire names are confirmed: Teltonika Green Driving
 * reports the type on AVL 253 and the magnitude on AVL 254, but the exact keys
 * Flespi delivers (and the magnitude scale) have to be read from raw
 * messages. The `sources` chains below carry the likely variants; a wrong name
 * simply never hits, while a right one starts scoring. Do not extend this
 * list by guessing — confirm against raw traffic.
 */
export async function seedSensorMappings(prisma: PrismaClient): Promise<void> {
  await prisma.sensorMapping.upsert({
    where: { id: '01900000-0000-7000-8000-000000000001' },
    update: {},
    create: {
      id: '01900000-0000-7000-8000-000000000001',
      organizationId: null,
      trackerType: 'teltonika',
      definitions: {
        harshEvent: {
          type: 'measurement',
          sources: ['avl.253', 'io_253'],
          unit: '',
        },
        harshValue: {
          type: 'measurement',
          sources: ['avl.254', 'io_254'],
          unit: 'g',
        },
      },
    },
  });
}
