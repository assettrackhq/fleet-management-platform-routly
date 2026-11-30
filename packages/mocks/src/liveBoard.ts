import { currentDriverByVehicle } from './activity';
import { statusOf, vehicles } from './data';
import { STREETS } from './dayPlan';
import { activeStatesOf, STATE_CATALOG } from './liveStates';
import { iso, minutesAgo, pick } from './liveSupport';
import { geofences } from './operations';
import { getVehicleEvents } from './planEvents';

// --- Live fleet board -------------------------------------------------------

/**
 * The channels this fleet reports. The board offers a column per entry, so
 * only the ones some returned vehicle carries are listed — as the API does,
 * which is what keeps a trailer's page free of an ignition tile.
 */
const SENSOR_CHANNELS = [
  { key: 'speed', unit: 'km/h', kind: 'number' as const, precision: 0 },
  { key: 'fuelLevel', unit: 'L', kind: 'number' as const, precision: 0 },
  { key: 'ignition', unit: null, kind: 'boolean' as const, precision: 0 },
];

/** Streets the seeded fleet drives on, for positions no geofence covers. */

/** `statusOf` says `stopped`; the live board's word for the same thing is `parked`. */
function liveStatus(position: Parameters<typeof statusOf>[0]) {
  const status = statusOf(position);
  return status === 'stopped' ? ('parked' as const) : status;
}

/**
 * What to call a position.
 *
 * A standing vehicle is named by the zone it stands in and a moving one by the
 * street, which is both what the backend does and what makes the two `source`
 * branches visible in the demo — the geofence name is a link, the address is not.
 */
function placeOf(index: number, isMoving: boolean) {
  if (isMoving) return { label: pick(STREETS, index), source: 'address' as const };
  const geofence = pick(geofences, index);
  return { label: geofence.name, source: 'geofence' as const, geofenceId: geofence.id };
}

export function fleetLive(
  params: {
    status?: string | null;
    /** Any of these active-state slugs, as the API reads `state=a,b`. */
    states?: string[];
    limit?: number;
    vehicleIds?: string[];
  } = {}
) {
  const wanted = params.vehicleIds?.length ? new Set(params.vehicleIds) : null;
  const current = currentDriverByVehicle();
  const rows = vehicles.flatMap((vehicle, index) => {
    if (wanted && !wanted.has(vehicle.id)) return [];
    const position = vehicle.lastPosition ?? null;
    // A towed asset has no ignition line: the channel is absent, not off.
    const isTowed = vehicle.assetClass === 'UNPOWERED';
    // Idling is an engine running: a towed asset is never in it.
    const derived = liveStatus(position);
    const status = isTowed && derived === 'idle' ? 'parked' : derived;
    const event =
      getVehicleEvents().find((candidate) => candidate.vehicleId === vehicle.id) ?? null;
    const place = position ? placeOf(index, status === 'moving') : null;
    const activeStates = activeStatesOf({
      status,
      geofenceSince: place?.source === 'geofence' ? minutesAgo(25 + (index % 5) * 17) : null,
      // A door open on every seventh unit, trailers included, whatever it is
      // doing: tied to a status, the demo showed it only at some hours.
      doorSince: index % 7 === 3 ? minutesAgo(4 + (index % 4) * 6) : null,
      // A panic button on every ninth unit, pressed inside its 15-minute hold.
      panicAt: index % 9 === 4 ? minutesAgo(2 + (index % 3) * 3) : null,
    });
    const row = {
      id: vehicle.id,
      name: vehicle.name,
      plateNumber: vehicle.plateNumber,
      group: vehicle.group ? { id: vehicle.group.id, name: vehicle.group.name } : null,
      driver: vehicle.driver ? { id: vehicle.driver.id, name: vehicle.driver.name } : null,
      currentDriver: current.get(vehicle.id) ?? null,
      assetClass: vehicle.assetClass ?? 'POWERED',
      status,
      lastSeen: position?.timestamp ?? null,
      // `course` is what the board rotates the arrow by, so it has no absent
      // state there: a position without a heading points north.
      position: position
        ? { lat: position.lat, lon: position.lon, course: position.course ?? 0 }
        : null,
      place,
      sensors: {
        speed: position?.speed ?? null,
        fuelLevel: position?.fuelLevel ?? null,
        ignition: position && !isTowed ? Boolean(position.ignition) : null,
      },
      speedLimit: vehicle.speedLimit ?? null,
      fuelTankVolume: vehicle.fuelTankVolume ?? null,
      lastEvent: event
        ? { id: event.id, type: event.type, timestamp: event.timestamp, data: event.data ?? null }
        : null,
      activeStates,
      primaryState: activeStates[0] ?? null,
    };
    return [row];
  });

  const byStatus = params.status ? rows.filter((row) => row.status === params.status) : rows;
  const wantedStates = params.states?.length ? new Set(params.states) : null;
  const matching = wantedStates
    ? byStatus.filter((row) => row.activeStates.some((state) => wantedStates.has(state.slug)))
    : byStatus;
  const limit = params.limit ?? matching.length;

  return {
    generatedAt: iso(new Date()),
    sensors: SENSOR_CHANNELS.filter((channel) =>
      rows.some((row) => row.sensors[channel.key as keyof typeof row.sensors] !== null)
    ),
    states: STATE_CATALOG,
    vehicles: matching.slice(0, limit),
    total: matching.length,
    isTruncated: matching.length > limit,
  };
}
