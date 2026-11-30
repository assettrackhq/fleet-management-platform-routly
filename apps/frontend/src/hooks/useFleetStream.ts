import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { type FleetStreamStatus, fleetStream } from '@/lib/fleetStream';

/**
 * The live socket's state, shared by every mounted user.
 *
 * Acquiring keeps the single socket open; the last hook out closes it. While
 * the status is anything but `live`, the live queries poll every fifteen
 * seconds, so a dropped socket degrades to the old rhythm rather than to a
 * frozen map; while it is `live` they still poll once a minute.
 */
export function useFleetStream(): FleetStreamStatus {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<FleetStreamStatus>(() => fleetStream.current);
  useEffect(() => fleetStream.acquire(queryClient, setStatus), [queryClient]);
  return status;
}
