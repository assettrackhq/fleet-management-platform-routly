import {
  DEFAULT_OFFLINE_THRESHOLD_MINUTES,
  isPastOfflineThreshold,
  parseTelemetryTimestamp,
} from '@routly/shared';

/** The Activity type, and the system event type slug it belongs to. */
export const OFFLINE_SLUG = 'offline';

const DEFAULT_THRESHOLD_MS = DEFAULT_OFFLINE_THRESHOLD_MINUTES * 60 * 1000;

/**
 * How recently the silence must have crossed the threshold for its opening to
 * alert. Ten minutes is ten one-minute ticks: room for a skipped or slow tick,
 * while the backlog after a deploy or an outage — trackers dead for days, or
 * every vehicle that crossed while the backend was down — opens its rows
 * silently instead of storming every `offline` rule on the first tick.
 */
const ALERT_WINDOW_MS = 10 * 60 * 1000;

export interface OfflineVehicle {
  id: string;
  ident: string | null;
  organizationId: string;
}

export interface OpenOffline {
  id: string;
  vehicleId: string;
  begin: Date;
}

export interface LastPosition {
  timestamp?: string | Date | null;
  lat?: number | null;
  lon?: number | null;
}

export interface OfflineOpen {
  vehicleId: string;
  begin: Date;
  lat: number | null;
  lon: number | null;
  thresholdMs: number;
  /** False for a silence that crossed the threshold before the alert window. */
  alert: boolean;
}

export interface OfflinePlan {
  opens: OfflineOpen[];
  closes: Array<{ id: string; end: Date }>;
}

/**
 * What one tick should write, decided in memory from what it already read.
 *
 * - Silent past the organisation's threshold and nothing open: open, dated to
 *   the last message — the moment the silence began, which is also the `since`
 *   the read path shows for offline. Deterministic, so a second instance or a
 *   repeated tick computes the same row and the unique key drops it.
 * - Open, and a message newer than its begin has been stored since: close it.
 *   The webhook normally does this on the message itself; this catches the
 *   one it could not see — a message that landed between this tick's read and
 *   its write. Closed at that newest message, which is the first one when the
 *   vehicle spoke once; when it spoke more, the webhook closed it on the next.
 * - Never reported: left alone. A tracker registered before it is installed is
 *   not offline in a sense anybody wants an alert for.
 */
export function planOfflineTransitions(input: {
  vehicles: OfflineVehicle[];
  open: OpenOffline[];
  positions: Map<string, LastPosition>;
  thresholdsMs: Map<string, number>;
  now: Date;
}): OfflinePlan {
  const openByVehicle = new Map<string, OpenOffline[]>();
  for (const row of input.open) {
    openByVehicle.set(row.vehicleId, [...(openByVehicle.get(row.vehicleId) ?? []), row]);
  }

  const plan: OfflinePlan = { opens: [], closes: [] };
  for (const vehicle of input.vehicles) {
    const position = vehicle.ident ? input.positions.get(vehicle.ident) : undefined;
    const lastSeen = parseTelemetryTimestamp(position?.timestamp);
    if (!position || !lastSeen) continue;

    let stillOpen = false;
    for (const row of openByVehicle.get(vehicle.id) ?? []) {
      if (lastSeen > row.begin) plan.closes.push({ id: row.id, end: lastSeen });
      else stillOpen = true;
    }
    if (stillOpen) continue;

    const thresholdMs = input.thresholdsMs.get(vehicle.organizationId) ?? DEFAULT_THRESHOLD_MS;
    if (!isPastOfflineThreshold(lastSeen, { offlineThresholdMs: thresholdMs, now: input.now })) {
      continue;
    }
    plan.opens.push({
      vehicleId: vehicle.id,
      begin: lastSeen,
      lat: position.lat ?? null,
      lon: position.lon ?? null,
      thresholdMs,
      alert: input.now.getTime() - (lastSeen.getTime() + thresholdMs) <= ALERT_WINDOW_MS,
    });
  }
  return plan;
}
