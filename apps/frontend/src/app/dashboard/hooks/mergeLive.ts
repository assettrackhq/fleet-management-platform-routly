import type { LiveVehicle } from '@/lib/api';
import type { FleetRow } from '../components';

const isCoordinate = (value: number) => Number.isFinite(value) && value !== 0;

/**
 * One list row with the live snapshot laid over it.
 *
 * The status always comes from the snapshot: it is streamed, and the legends
 * have to agree with the strip above them. Position, course and speed come
 * from it too whenever it is at least as new as the row — the map draws its
 * markers from these rows, and the list behind them is polled once a minute,
 * so without this a streamed position never moved a marker.
 */
export function mergeLive(vehicle: FleetRow, live: LiveVehicle | undefined): FleetRow {
  if (!live) return vehicle;
  const merged: FleetRow = {
    ...vehicle,
    live,
    status: live.status === 'parked' ? 'stopped' : live.status,
  };

  const position = live.position;
  if (!position || !isCoordinate(position.lat) || !isCoordinate(position.lon)) return merged;
  const liveAt = live.lastSeen ? Date.parse(live.lastSeen) : Number.NaN;
  const rowAt = vehicle.lastSeen ? Date.parse(vehicle.lastSeen) : Number.NaN;
  if (Number.isFinite(rowAt) && !(liveAt >= rowAt)) return merged;

  const speed = live.sensors.speed;
  return {
    ...merged,
    lat: position.lat,
    lng: position.lon,
    heading: position.course,
    speed: typeof speed === 'number' ? speed : merged.speed,
    lastSeen: live.lastSeen ?? merged.lastSeen,
  };
}
