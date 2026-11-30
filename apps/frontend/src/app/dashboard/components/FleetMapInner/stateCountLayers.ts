import type { FilterSpecification, Map } from 'maplibre-gl';
import { resolveMapFonts } from '@/lib/mapStyle';
import { SOURCE_ID, STATE_COUNT_LAYER_ID, STATE_COUNT_TEXT_LAYER_ID } from './constants';

/** Offset from the marker's centre to its upper-right shoulder, in pixels. */
const OFFSET: [number, number] = [10, -10];

const MANY_STATES: FilterSpecification = [
  'all',
  ['!', ['has', 'point_count']],
  ['>', ['get', 'stateCount'], 1],
];

/**
 * A small count on a marker whose unit is in more than one state.
 *
 * The marker wears one colour; "Door open" over "In geofence" over "Parked"
 * is three facts. The count says there is more to read without drawing three
 * markers, and the list and the panel name them. Neutral fill, ringed in the
 * marker's own colour, so it reads on either basemap.
 */
export function addStateCountLayers(mapInstance: Map, isDarkMap: boolean) {
  mapInstance.addLayer({
    id: STATE_COUNT_LAYER_ID,
    type: 'circle',
    source: SOURCE_ID,
    filter: MANY_STATES,
    paint: {
      'circle-radius': 6.5,
      'circle-color': isDarkMap ? '#0f172a' : '#ffffff',
      'circle-stroke-width': 1.5,
      'circle-stroke-color': ['get', 'color'],
      'circle-translate': OFFSET,
    },
  });

  mapInstance.addLayer({
    id: STATE_COUNT_TEXT_LAYER_ID,
    type: 'symbol',
    source: SOURCE_ID,
    filter: MANY_STATES,
    layout: {
      'text-field': ['to-string', ['get', 'stateCount']],
      'text-font': resolveMapFonts(true),
      'text-size': 9,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: {
      'text-color': isDarkMap ? '#ffffff' : '#0f172a',
      'text-translate': OFFSET,
    },
  });
}
