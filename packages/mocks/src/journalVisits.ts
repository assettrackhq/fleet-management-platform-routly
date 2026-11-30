import { vehicles } from './data';
import { fixtureUuid } from './fixtureUuid';
import { iso, vehicleOf } from './journalRow';
import { geofences } from './operations/geofences';

const HOUR = 3_600_000;

/**
 * A week of geofence visits, deterministic so two loads tell one story: each
 * of the first units calls at a site a day, and two are inside one now.
 */
export const buildGeofenceVisits = () =>
  vehicles.slice(0, 10).flatMap((vehicle, index) =>
    Array.from({ length: 7 }, (_, day) => {
      const site = geofences[(index + day) % geofences.length];
      const now = Date.now();
      const open = day === 0 && index < 2;
      const begin = open
        ? now - (20 + index * 25) * 60_000
        : now - day * 24 * HOUR - (2 + (index % 8)) * HOUR - index * 5 * 60_000;
      const minutes = 15 + ((index * 7 + day * 13) % 150);
      const end = begin + minutes * 60_000;
      return {
        id: fixtureUuid(`act_visit_${vehicle.id}_${day}`),
        vehicleId: vehicle.id,
        driverId: vehicle.driver?.id ?? null,
        type: 'geofence-visit',
        begin: iso(begin),
        end: open || end > now ? null : iso(end),
        metrics: { geofenceId: site.id, duration: minutes * 60 },
        partition: site.id,
        category: null,
        comment: null,
        tags: [] as string[],
        severity: 'LOW' as const,
        Driver: vehicle.driver ? { id: vehicle.driver.id, name: vehicle.driver.name } : null,
        Vehicle: vehicleOf(vehicle.id),
      };
    })
  );

export type VisitActivity = ReturnType<typeof buildGeofenceVisits>[number];
