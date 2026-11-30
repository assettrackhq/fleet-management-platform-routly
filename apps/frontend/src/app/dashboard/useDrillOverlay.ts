import { useMemo } from 'react';
import { useTrip } from '@/hooks';
import { useEvent } from '@/hooks/useEvents';
import type { MapOverlay } from './components/FleetMapInner/useMapOverlay';
import type { DrillState } from './drillSearch';

/**
 * What the live map draws for the drill-down in the URL: the picked trip's
 * track, or where the picked event — a fill or drain among them — happened.
 * Read from the URL, not handed up by the panel, so a reload draws the same
 * thing before the panel has rendered a row. The queries are the ones the
 * panel reads, so the two share a request.
 */
export function useDrillOverlay({ section, item }: DrillState): MapOverlay | null {
  const pointed = section === 'events' || section === 'fuel';
  const trip = useTrip(section === 'trips' ? item : undefined);
  const event = useEvent(pointed ? item : undefined);
  const track = section === 'trips' && item ? trip.data?.track : undefined;
  const lat = pointed && item ? event.data?.lat : null;
  const lon = pointed && item ? event.data?.lon : null;

  return useMemo(() => {
    if (track && track.length > 0) return { track };
    if (typeof lat === 'number' && typeof lon === 'number') return { point: { lat, lon } };
    return null;
  }, [track, lat, lon]);
}
