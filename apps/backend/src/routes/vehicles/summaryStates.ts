import type { FastifyInstance } from 'fastify';
import {
  assembleActiveStates,
  type LiveStatus,
  loadOpenStates,
  type StateDisplay,
  stateCatalog,
} from '../../services/fleetStream/activeStates/index.js';
import {
  getLatestEventByVehicle,
  type LatestEvent,
} from '../../services/fleetStream/latestEvents.js';

/** A state the unit list shows, with how many counted vehicles hold it. */
interface StateCount {
  slug: string;
  name: string;
  color: string | null;
  icon: string | null;
  priority: number;
  showOnMap: boolean;
  showInUnitList: boolean;
  count: number;
}

/**
 * How many of the counted vehicles hold each state the unit list shows,
 * highest priority first: the legend's order and colours, every state
 * listed even at zero.
 *
 * Each vehicle's states are assembled exactly as the live board assembles
 * them, so the counts agree with the chips: a towed asset is never idling
 * (its status never is), a hidden type is never counted, and a held POINT
 * type counts only while its last event is inside the hold window.
 */
export async function countStates(
  fastify: FastifyInstance,
  counted: Array<{ id: string; status: LiveStatus }>,
  displays: Map<string, StateDisplay>
): Promise<StateCount[]> {
  const catalog = stateCatalog(displays).filter((entry) => entry.showInUnitList);
  if (catalog.length === 0) return [];

  const ids = counted.map((vehicle) => vehicle.id);
  // The last event only matters to a POINT type that holds; skip the read
  // when the organization has none.
  const needsEvents = [...displays.values()].some(
    (known) => known.stateMode === 'POINT' && known.display.holdMinutes > 0
  );
  const [openRows, lastEvents] = await Promise.all([
    loadOpenStates(fastify.prisma, ids),
    needsEvents ? getLatestEventByVehicle(fastify.prisma, ids) : new Map<string, LatestEvent>(),
  ]);
  const openByVehicle = new Map<string, Array<{ type: string; begin: Date }>>();
  for (const row of openRows) {
    const list = openByVehicle.get(row.vehicleId) ?? [];
    list.push({ type: row.type, begin: row.begin });
    openByVehicle.set(row.vehicleId, list);
  }

  const tally = new Map<string, number>();
  for (const vehicle of counted) {
    const lastEvent = lastEvents.get(vehicle.id);
    const states = assembleActiveStates({
      status: vehicle.status,
      openStates: openByVehicle.get(vehicle.id) ?? [],
      lastEvent: lastEvent ? { type: lastEvent.type, timestamp: lastEvent.timestamp } : null,
      displays,
    });
    for (const state of states) tally.set(state.slug, (tally.get(state.slug) ?? 0) + 1);
  }
  return catalog.map((entry) => ({ ...entry, count: tally.get(entry.slug) ?? 0 }));
}
