import * as maplibregl from 'maplibre-gl';
import { useEffect, useMemo, useRef } from 'react';
import { createEndpointPopup } from '@/components/map/vehiclePopup';
import { useVehicleEvents } from '@/hooks';
import type { EventResponse } from '@/lib/api';
import { eventMarkerHex } from '@/lib/eventAppearance';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { formatDateTime, TIME_SECONDS } from '@/lib/locale';

interface PlaybackEventMarkersProps {
  map: maplibregl.Map | null;
  vehicleId: string;
  /** The route casing, so each dot is ringed the way the line is on this basemap. */
  ringColor: string;
  startTime: string;
  endTime: string;
}

function createEventMarkerEl(color: string, ringColor: string): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = '12px';
  el.style.height = '12px';
  el.style.borderRadius = '50%';
  el.style.backgroundColor = color;
  el.style.border = `2px solid ${ringColor}`;
  el.style.boxShadow = '0 1px 3px rgba(0,0,0,0.4)';
  el.style.cursor = 'pointer';
  return el;
}

export function PlaybackEventMarkers({
  map,
  vehicleId,
  ringColor,
  startTime,
  endTime,
}: PlaybackEventMarkersProps) {
  const eventLabel = useEventTypeLabel();
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const { data } = useVehicleEvents(vehicleId, {
    from: startTime,
    to: endTime,
    limit: 100,
  });

  const events = useMemo(() => data?.data ?? [], [data?.data]);

  // Place markers on map
  useEffect(() => {
    // Clean up old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (!map || events.length === 0) return;

    const newMarkers = events
      .filter((e: EventResponse) => e.lat != null && e.lon != null)
      .map((event: EventResponse) => {
        const color = eventMarkerHex(event.type);
        const el = createEventMarkerEl(color, ringColor);
        const time = formatDateTime(new Date(event.timestamp), TIME_SECONDS);
        const popup = new maplibregl.Popup({ offset: 10 }).setDOMContent(
          createEndpointPopup(eventLabel(event.type), time)
        );

        return new maplibregl.Marker({ element: el })
          .setLngLat([event.lon!, event.lat!])
          .setPopup(popup)
          .addTo(map);
      });

    markersRef.current = newMarkers;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
    };
    // `eventLabel` changes when the language does, which is exactly when these
    // popups need redrawing; `ringColor` when the basemap flips.
  }, [map, events, eventLabel, ringColor]);

  return null;
}
