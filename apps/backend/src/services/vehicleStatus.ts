import {
  type AssetClass,
  deriveVehicleStatus,
  type TelemetryPosition,
  type VehicleStatus,
} from '@routly/shared';
import { DEFAULT_OFFLINE_THRESHOLD_MINUTES } from './settings.js';

export type PositionData = TelemetryPosition;

/**
 * Compute vehicle status from position data.
 *
 * The rule itself lives in `@routly/shared` so the web and mobile apps read the
 * same one; this keeps the name the routes already call. Pass the vehicle's
 * `assetClass` with it: without one, a trailer whose tracker is wired into the
 * tractor's ignition is reported as idling.
 */
export function computeVehicleStatus(
  position: PositionData | null,
  options?: { offlineThresholdMs?: number; assetClass?: AssetClass }
): VehicleStatus {
  return deriveVehicleStatus(position, {
    offlineThresholdMs: options?.offlineThresholdMs ?? getOfflineThresholdMs(),
    assetClass: options?.assetClass,
  });
}

export function getOfflineThresholdMs(minutes: number = DEFAULT_OFFLINE_THRESHOLD_MINUTES): number {
  return minutes * 60 * 1000;
}
