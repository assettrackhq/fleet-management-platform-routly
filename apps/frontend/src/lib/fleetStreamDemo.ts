import type { QueryClient } from '@tanstack/react-query';
import type { FleetLiveResponse } from './api/fleet';
import { fleetLiveKeys } from './queryKeys';

/** The demo has no backend, so its fleet drifts on a timer instead. */
export const isDemoStream = import.meta.env.VITE_DEMO === 'true';
export const DEMO_DRIFT_MS = 3000;
const DEMO_STEP_DEG = 0.0002;

/** A stable phase per vehicle, so every snapshot moves it the same way. */
function phaseOf(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash % 360);
}

/**
 * Demo mode: moving vehicles creep along, so the demo reads as live. Every
 * live snapshot in the cache moves a vehicle by the same step, and its course
 * follows the step, so the map's arrow points where the marker goes.
 */
export function driftDemoFleet(queryClient: QueryClient): void {
  const now = new Date().toISOString();
  const tick = Date.now() / 1000;
  queryClient.setQueriesData<FleetLiveResponse>({ queryKey: fleetLiveKeys.all }, (old) => {
    if (!old) return old;
    let changed = false;
    const vehicles = old.vehicles.map((row) => {
      if (row.status !== 'moving' || !row.position) return row;
      changed = true;
      const angle = tick / 10 + phaseOf(row.id);
      const north = Math.sin(angle) * DEMO_STEP_DEG;
      const east = Math.cos(angle) * DEMO_STEP_DEG;
      const course = Math.round(((Math.atan2(east, north) * 180) / Math.PI + 360) % 360);
      return {
        ...row,
        lastSeen: now,
        position: { lat: row.position.lat + north, lon: row.position.lon + east, course },
      };
    });
    return changed ? { ...old, vehicles, generatedAt: now } : old;
  });
}
