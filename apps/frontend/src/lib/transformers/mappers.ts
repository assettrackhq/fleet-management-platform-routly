import { deriveVehicleStatus } from '@routly/shared';
import type { EventResponse, VehicleResponse } from '../api/types';
import type { VehicleEventRow, VehicleRow } from './types';

/**
 * Transform API vehicle response to frontend VehicleRow type
 */
export function transformVehicle(apiVehicle: VehicleResponse): VehicleRow {
  const vAny = apiVehicle as unknown as Record<string, string | number | null | undefined>;
  const position = apiVehicle.lastPosition;
  const stats = apiVehicle.todayStats;
  const hasPosition =
    position !== undefined &&
    position !== null &&
    typeof position.lat === 'number' &&
    typeof position.lon === 'number' &&
    Number.isFinite(position.lat) &&
    Number.isFinite(position.lon) &&
    position.lat !== 0 &&
    position.lon !== 0;
  const hasSpeed =
    position !== undefined && position !== null && typeof position.speed === 'number';
  const hasFuel =
    position !== undefined && position !== null && typeof position.fuelLevel === 'number';

  // One rule, in `@routly/shared`, for the web app, the mobile app and the API.
  // This screen has always called a parked vehicle "stopped".
  //
  // The asset class goes with it: a trailer has no ignition line of its own,
  // and the one its tracker is spliced into belongs to whatever is pulling it.
  // Without this it reads as idling in a yard it is parked in.
  //
  // note: a fallback, not the source. `mergeLive` replaces this status with
  // the live snapshot's wherever the snapshot names the unit, but the snapshot
  // stops at 500 units (`/v1/fleet/live?limit=`, isTruncated past it) and
  // `/v1/vehicles` rows carry no status of their own, so a unit past the cap,
  // or any unit before the first snapshot lands, has only this. Upgrade path:
  // send the derived status and active states on the `/v1/vehicles` rows, and
  // drop this derivation once every row arrives with them.
  const derived = deriveVehicleStatus(position, { assetClass: apiVehicle.assetClass });
  const status: VehicleRow['status'] = derived === 'parked' ? 'stopped' : derived;

  return {
    id: apiVehicle.id,
    name: apiVehicle.name,
    plateNumber: apiVehicle.plateNumber,
    status,
    assetClass: apiVehicle.assetClass,
    speed: hasSpeed ? position!.speed : null,
    location: '', // We don't have reverse geocoding yet
    fuel: hasFuel ? (position!.fuelLevel as number) : null,
    fuelTankVolume: apiVehicle.fuelTankVolume ?? null,
    lat: hasPosition ? position!.lat : null,
    lng: hasPosition ? position!.lon : null,
    lastSeen: position?.timestamp,
    heading: hasPosition ? position!.course : null,
    trips: stats?.trips ?? 0,
    distance: stats?.distance ?? 0,
    maxSpeed: stats?.maxSpeed ?? 0,
    speedingCount: stats?.speedingCount ?? 0,
    harshCount: stats?.harshCount ?? 0,
    idleMinutes: stats?.idleMinutes ?? 0,
    fuelUsed: stats?.fuelUsed ?? 0,
    driver: apiVehicle.driver?.name,
    driverId: apiVehicle.driverId ?? undefined,
    currentDriver: apiVehicle.currentDriver
      ? {
          id: apiVehicle.currentDriver.id,
          name: apiVehicle.currentDriver.name,
          since: apiVehicle.currentDriver.since,
          source: apiVehicle.currentDriver.source,
        }
      : null,
    // Both halves, as the vehicle form records them; the brand alone was shown
    // under a "Type" label.
    makeAndModel:
      [apiVehicle.brand, apiVehicle.model].filter((part) => part?.trim()).join(' ') || undefined,
    trackerImei: vAny.ident
      ? String(vAny.ident)
      : vAny.providerDeviceId
        ? String(vAny.providerDeviceId)
        : undefined,
  };
}

/**
 * Transform API vehicles list to frontend format
 */
export function transformVehicles(apiVehicles: VehicleResponse[]): VehicleRow[] {
  return apiVehicles.map(transformVehicle);
}

/**
 * Transform API event response to frontend VehicleEventRow type
 */
export function transformEvent(apiEvent: EventResponse): VehicleEventRow {
  const data = apiEvent.data as Record<string, unknown>;
  const toNumber = (value: unknown): number | undefined =>
    typeof value === 'number' ? value : undefined;
  // The calculators call it `duration`; the configurable trigger engine calls
  // it `durationSeconds`. This whitelist only knew the first, so a Parking or
  // Stop event arrived in the UI with its length stripped out.
  const durationSeconds = toNumber(data.duration) ?? toNumber(data.durationSeconds);
  const maxSpeed = toNumber(data.maxSpeed);
  const speed =
    toNumber(data.speed) ?? toNumber(data.currentSpeed) ?? toNumber(data.endSpeed) ?? maxSpeed;
  const limit = toNumber(data.threshold) ?? toNumber(data.limit) ?? toNumber(data.zoneSpeedLimit);
  const volume = toNumber(data.fillAmount) ?? toNumber(data.drainAmount) ?? toNumber(data.volume);
  const reason =
    typeof data.startReason === 'string'
      ? data.startReason
      : typeof data.endReason === 'string'
        ? data.endReason
        : typeof data.drainType === 'string'
          ? data.drainType
          : undefined;
  const geofenceId = typeof data.geofenceId === 'string' ? data.geofenceId : undefined;
  const geofenceName = typeof data.geofenceName === 'string' ? data.geofenceName : undefined;

  return {
    id: apiEvent.id,
    type: apiEvent.type as VehicleEventRow['type'],
    timestamp: apiEvent.timestamp,
    data: {
      duration: durationSeconds,
      distance: toNumber(data.distance),
      maxSpeed,
      avgSpeed: toNumber(data.avgSpeed),
      speed,
      limit,
      volume,
      reason,
      geofenceId,
      geofenceName,
      dwellMinutes: toNumber(data.dwellMinutes),
      minDwell: toNumber(data.minDwell),
      maxDwell: toNumber(data.maxDwell),
      currentSpeed: toNumber(data.currentSpeed),
      zoneSpeedLimit: toNumber(data.zoneSpeedLimit),
      // Threshold-trigger events describe themselves with these: LOW_FUEL, for
      // one, carries its level as `value` against `threshold`.
      durationSeconds,
      value: toNumber(data.value),
      threshold: toNumber(data.threshold),
      parameter: typeof data.parameter === 'string' ? data.parameter : undefined,
    },
  };
}
