import { useQuery } from '@tanstack/react-query';
import { type FleetLiveParams, getFleetLive } from '@/lib/api';
import { isDemoStream } from '@/lib/fleetStreamDemo';
import { fleetLiveKeys } from '@/lib/queryKeys';
import { useFleetStream } from './useFleetStream';

/**
 * Live as a snapshot plus a stream.
 *
 * The snapshot loads once; `/v1/fleet/stream` patches it from there on, and a
 * one-minute poll keeps running underneath as a safety net (not in demo mode).
 * While the socket is down the poll runs every fifteen seconds instead — four
 * times the rate of the period-aggregate list, which is right: an aggregate
 * over today does not move between two glances at the screen, and a speed
 * does.
 */
const LIVE_REFRESH_MS = 15 * 1000;
/**
 * A socket can be open and still silent — a proxy that swallows frames, a
 * server that fails to build its rows — and then "Live" sits on a frozen
 * snapshot. A slow poll underneath bounds how stale that can get.
 */
const STREAM_SAFETY_NET_MS = 60 * 1000;
/** The demo's stream is a timer in this tab: it cannot go silent, and a poll
  would snap its drifting markers back to the seeded positions every minute. */
const safetyNetMs = isDemoStream ? false : STREAM_SAFETY_NET_MS;

/** One vehicle's live state, for its card. Same endpoint, same refresh rate. */
export function useVehicleLive(vehicleId: string | undefined) {
  const query = useFleetLive(
    { vehicleIds: vehicleId ? [vehicleId] : [] },
    {
      enabled: Boolean(vehicleId),
    }
  );
  return {
    ...query,
    live: query.data?.vehicles[0],
    channels: query.data?.sensors ?? [],
  };
}

export function useFleetLive(params: FleetLiveParams = {}, options?: { enabled?: boolean }) {
  const stream = useFleetStream();
  return useQuery({
    queryKey: fleetLiveKeys.list(params),
    queryFn: () => getFleetLive(params),
    enabled: options?.enabled ?? true,
    // Keeping the previous readings on screen while the next poll lands: a
    // table that blanks every fifteen seconds is unreadable.
    placeholderData: (previous) => previous,
    staleTime: LIVE_REFRESH_MS,
    // The stream owns the refresh while it is up, with a slow poll as the
    // safety net; while the socket is down the poll carries it alone.
    refetchInterval: stream === 'live' ? safetyNetMs : LIVE_REFRESH_MS,
  });
}
