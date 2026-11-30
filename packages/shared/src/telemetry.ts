/**
 * What a tracked asset is doing right now, derived from its last position.
 *
 * The rule lived in three places — the backend's list and summary handlers, the
 * web app's transformer, and the mobile app — and the three had already drifted
 * apart on what counts as offline and what a stopped vehicle is called. A
 * vehicle could read "parked" in one place and "moving" in another from the
 * same row, so the rule lives here now and each of them asks for it.
 *
 * The vocabulary is not universal, and that is the second thing this file is
 * for. "Idle" means the engine is running and the thing is not moving, which
 * takes an ignition line; a trailer, a container, a skip or a generator has
 * none, so for those the status could only ever be "parked" — and "parked" is
 * the wrong word for a container anyway. So the derivation and the words both
 * depend on what kind of asset it is, and an asset with no engine is never
 * reported as idling rather than being reported as idling never.
 */

export const AssetClasses = ['POWERED', 'UNPOWERED'] as const;

/**
 * `POWERED` is anything with an engine of its own and an ignition line to
 * report: a van, a tractor unit, a wheel loader. `UNPOWERED` is anything towed,
 * dropped or carried — a trailer, a container, a skip, a plant item on a
 * low-loader — which is either in motion or it is not.
 */
export type AssetClass = (typeof AssetClasses)[number];

/** What a fleet is, until someone says otherwise. */
const DEFAULT_ASSET_CLASS: AssetClass = 'POWERED';

export const VehicleStatuses = ['moving', 'parked', 'idle', 'offline'] as const;

export type VehicleStatus = (typeof VehicleStatuses)[number];

/**
 * Which statuses an asset of this class can actually be in.
 *
 * Legends and filters ask for this rather than listing all four: offering
 * "Idle" on a screen of trailers is offering a filter that will always come
 * back empty, which reads as a broken fleet rather than an impossible question.
 */
export function statusesFor(assetClass: AssetClass): readonly VehicleStatus[] {
  return assetClass === 'UNPOWERED' ? (['moving', 'parked', 'offline'] as const) : VehicleStatuses;
}

/**
 * The English words, per class.
 *
 * `parked` is the value on the wire and "Stopped" is the word on the screen:
 * the web app had been translating one to the other in four separate places
 * and the mobile app had not, so the same vehicle was parked on a phone and
 * stopped in a browser. Translating it once, here, is the point.
 *
 * `idle` appears in the unpowered column although it is never derived for one:
 * a trailer whose tracker is wired into the tractor's ignition will report it,
 * and a row has to say something.
 */
const STATUS_LABELS: Record<AssetClass, Record<VehicleStatus, string>> = {
  POWERED: {
    moving: 'Moving',
    idle: 'Idling',
    parked: 'Stopped',
    offline: 'No signal',
  },
  UNPOWERED: {
    moving: 'In motion',
    idle: 'In motion',
    parked: 'At rest',
    offline: 'No signal',
  },
};

export function vehicleStatusLabel(
  status: VehicleStatus,
  assetClass: AssetClass = DEFAULT_ASSET_CLASS
): string {
  return STATUS_LABELS[assetClass][status];
}

/**
 * Red means "we have lost contact with this tracker", everywhere in the product.
 *
 * This map must not say the opposite of the web app's — parked red, offline grey
 * against the web's parked grey, offline red — or the same vehicle would be
 * alarming on the phone and calm in the browser, or the other way round. A parked
 * vehicle is not a problem; a silent one is.
 */
export const VehicleStatusColors: Record<VehicleStatus, string> = {
  moving: '#22c55e', // green-500
  parked: '#9ca3af', // gray-400
  idle: '#eab308', // yellow-500
  offline: '#ef4444', // red-500
};

/** Minutes without a position after which a vehicle is considered offline. */
export const DEFAULT_OFFLINE_THRESHOLD_MINUTES = 10;

/** Above this speed the vehicle is moving rather than idling. km/h. */
const MOVING_SPEED_THRESHOLD_KMH = 5;

export interface TelemetryPosition {
  lat?: number | null;
  lon?: number | null;
  speed?: number | null;
  ignition?: number | boolean | null;
  timestamp?: string | Date | null;
}

/**
 * ClickHouse hands back `2026-01-08 11:22:34.000` — a space, and no zone.
 *
 * Parsed as-is that is a local time on some platforms and invalid on others,
 * which is how a fresh position could be read as hours old and the vehicle
 * shown offline.
 */
export function withUtcZone(value: string): string {
  if (!value || /Z$|[+-]\d{2}:?\d{2}$/.test(value)) return value;
  return `${value.replace(' ', 'T')}Z`;
}

/** The same text as an instant, or null when it is not one. */
export function parseTelemetryTimestamp(value?: string | Date | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const parsed = new Date(withUtcZone(value.replace(' ', 'T')));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** `0, 0` is the null island, which trackers report when they have no fix. */
export function hasValidCoordinates(lat?: number | null, lon?: number | null): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  return !(lat === 0 && lon === 0);
}

export interface VehicleStatusOptions {
  /** Defaults to `DEFAULT_OFFLINE_THRESHOLD_MINUTES`. */
  offlineThresholdMs?: number;
  /** Defaults to now; passing it keeps tests and replays deterministic. */
  now?: Date;
  /** Defaults to `POWERED`, which is what most of a fleet is. */
  assetClass?: AssetClass;
}

/**
 * Whether a tracker last heard at `lastSeen` has been silent past the offline
 * threshold. The one comparison behind the derived `offline` status and the
 * backend's scheduled offline evaluation, so the map and the Activity row
 * cannot disagree about when a vehicle went offline.
 */
export function isPastOfflineThreshold(
  lastSeen: Date,
  options: Pick<VehicleStatusOptions, 'offlineThresholdMs' | 'now'> = {}
): boolean {
  const offlineThresholdMs =
    options.offlineThresholdMs ?? DEFAULT_OFFLINE_THRESHOLD_MINUTES * 60 * 1000;
  const now = options.now ?? new Date();
  return now.getTime() - lastSeen.getTime() > offlineThresholdMs;
}

export function deriveVehicleStatus(
  position: TelemetryPosition | null | undefined,
  options: VehicleStatusOptions = {}
): VehicleStatus {
  if (!position || !hasValidCoordinates(position.lat, position.lon)) return 'offline';

  const lastSeen = parseTelemetryTimestamp(position.timestamp);
  if (!lastSeen) return 'offline';
  if (isPastOfflineThreshold(lastSeen, options)) return 'offline';

  if (typeof position.speed === 'number' && position.speed > MOVING_SPEED_THRESHOLD_KMH) {
    return 'moving';
  }

  // Ignition says nothing about a thing with no engine. A trailer's tracker
  // either has no ignition line at all or is spliced into the tractor's, in
  // which case it reports the tractor idling at a depot the trailer is parked
  // at. Either way the answer is the same: it is not moving.
  const assetClass = options.assetClass ?? DEFAULT_ASSET_CLASS;
  if (assetClass === 'POWERED' && (position.ignition === 1 || position.ignition === true)) {
    return 'idle';
  }

  return 'parked';
}
