import { EventEmitter } from 'node:events';

/**
 * Ingest turned into fan-out: the vehicles of one organisation that moved in
 * one webhook batch. Small on purpose — the instance holding the sockets
 * builds the full live rows itself (see `liveRow.ts`), so one Redis message
 * per organisation per batch carries every vehicle in it.
 */
export interface FleetUpdate {
  organizationId: string;
  vehicleIds: string[];
}

/**
 * What a socket hears: its own organisation, and only the vehicles its grants
 * name. `accessibleVehicleIds` is null for an unrestricted role (the whole
 * organisation) and a concrete set — possibly empty — for a grant-restricted
 * user, exactly as `resolveVehicleScope` answers.
 */
interface StreamAudience {
  organizationId: string;
  accessibleVehicleIds: string[] | null;
}

/**
 * One vehicle's delivery test. The channel already scopes by organisation, so
 * this is the second gate: a grant-restricted socket never hears a vehicle
 * outside its set, even when the batch names it.
 */
export function canDeliver(
  audience: StreamAudience,
  update: FleetUpdate,
  vehicleId: string
): boolean {
  if (update.organizationId !== audience.organizationId) return false;
  if (!update.vehicleIds.includes(vehicleId)) return false;
  if (audience.accessibleVehicleIds === null) return true;
  return audience.accessibleVehicleIds.includes(vehicleId);
}

export const channelFor = (organizationId: string): string => `fleet:${organizationId}`;

/**
 * Same-instance delivery: Redis pub/sub echoes to the publishing instance too,
 * but the unit-test mock has no `publish` at all, and a second instance is not
 * what a test is proving. Publish tries Redis first and only falls back here.
 */
export const localBus = new EventEmitter();
localBus.setMaxListeners(0);

/** A payload off the wire, or null when it is not a well-formed update. */
export function parseFleetUpdate(payload: unknown): FleetUpdate | null {
  if (typeof payload !== 'string') return null;
  try {
    const parsed = JSON.parse(payload) as Partial<FleetUpdate>;
    if (typeof parsed?.organizationId !== 'string' || !Array.isArray(parsed.vehicleIds)) {
      return null;
    }
    return {
      organizationId: parsed.organizationId,
      vehicleIds: parsed.vehicleIds.filter((id): id is string => typeof id === 'string'),
    };
  } catch {
    return null;
  }
}
