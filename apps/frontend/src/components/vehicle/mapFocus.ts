import { createContext, useContext } from 'react';

/** What the mini-map should single out: a stretch of the track, or one point. */
export interface MapFocus {
  /** Epoch ms; the track between these is drawn over the rest. */
  span?: { from: number; to: number };
  /** One position, marked and centred — a row of the message log. */
  point?: { lat: number; lon: number };
}

interface MapFocusState {
  focus: MapFocus | null;
  setFocus: (focus: MapFocus | null) => void;
}

/**
 * Lets a row anywhere on the page point at the mini-map: hovering a day row
 * lights its stretch of the track, "On the map" in the message log marks the
 * message. Outside the page there is nothing to point at, so the default
 * ignores it.
 */
export const MapFocusContext = createContext<MapFocusState>({ focus: null, setFocus: () => {} });

export const useMapFocus = () => useContext(MapFocusContext);
