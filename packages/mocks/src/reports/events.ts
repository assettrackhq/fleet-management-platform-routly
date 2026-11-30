import { drivers, events, vehicles } from '../data';
import { geofences } from '../operations/geofences';
import { envelope, period, type ReportBody } from './shared';

/**
 * The EVENTS report in the backend's wire shape (`toApiReport`), from the
 * events fixture: newest first, the types and vehicles asked for, and the
 * geofence filter applied after the match count, as the backend does it.
 */

/** Metres between two points; the zones in the demo are all circles. */
function metres(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

export function eventsReportResponse(body: ReportBody) {
  const { from, to } = period(body);
  const matched = events
    .filter((e) => e.timestamp >= from && e.timestamp <= to)
    .filter((e) => !body.eventTypes?.length || body.eventTypes.includes(e.type))
    .filter((e) => !body.vehicleIds?.length || body.vehicleIds.includes(e.vehicleId))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const zones = geofences.filter((g) => body.geofenceIds?.includes(g.id));
  const inZone = (lat?: number | null, lon?: number | null) =>
    lat != null &&
    lon != null &&
    zones.some((g) => metres(lat, lon, g.centerLat, g.centerLon) <= g.radius);
  const kept = body.geofenceIds?.length
    ? matched.filter((e) => inZone(e.lat, e.lon) === (body.geofenceMode !== 'outside'))
    : matched;
  const rows = kept.map((e) => {
    const vehicle = vehicles.find((v) => v.id === e.vehicleId);
    const end = e.endTimestamp ? new Date(e.endTimestamp).getTime() : null;
    const data = (e.data ?? {}) as Record<string, unknown>;
    return {
      id: e.id,
      name: vehicle?.name ?? 'Unknown',
      vehicleName: vehicle?.name ?? 'Unknown',
      vehicleId: e.vehicleId,
      plateNumber: vehicle?.plateNumber ?? 'Unknown',
      driverName: drivers.find((d) => d.id === vehicle?.driverId)?.name,
      eventType: e.type,
      timestamp: e.timestamp,
      endTimestamp: e.endTimestamp,
      duration:
        end !== null
          ? Math.round((end - new Date(e.timestamp).getTime()) / 1000)
          : typeof data.duration === 'number'
            ? data.duration
            : undefined,
      lat: e.lat,
      lon: e.lon,
      data,
    };
  });
  return {
    ...envelope(body, 'DATE'),
    rows,
    totalCount: matched.length,
    ...(kept.length !== matched.length && { filteredCount: kept.length }),
  };
}
