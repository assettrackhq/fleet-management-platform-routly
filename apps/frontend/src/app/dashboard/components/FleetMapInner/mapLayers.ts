import type { Map } from 'maplibre-gl';
import { resolveMapFonts } from '@/lib/mapStyle';
import {
  CLUSTER_COUNT_LAYER_ID,
  CLUSTER_LAYER_ID,
  LABEL_LAYER_ID,
  LABEL_MIN_ZOOM,
  SELECTED_LAYER_ID,
  SOURCE_ID,
  UNCLUSTERED_LAYER_ID,
} from './constants';
import { ARROW_ICON_PREFIX, DOT_ICON_PREFIX, registerVehicleIcons } from './markerIcons';
import { addOverlayLayers } from './overlayLayers';
import { addStateCountLayers } from './stateCountLayers';

/**
 * Cluster and selection colours, which have to answer to the ground under them:
 * the old fixed set ended at #0A422D, a green so dark that the largest clusters
 * disappeared into the dark basemap — exactly the ones standing for the most
 * vehicles.
 */
function fleetPaint(isDarkMap: boolean) {
  return isDarkMap
    ? {
        small: '#4ade80',
        medium: '#22c55e',
        large: '#16a34a',
        ring: 'rgba(8,20,14,0.85)',
        count: '#08130d',
      }
    : {
        small: '#16a34a',
        medium: '#15803d',
        large: '#14532d',
        ring: 'rgba(255,255,255,0.9)',
        count: '#ffffff',
      };
}

/**
 * Draws the fleet as arrows that point where each vehicle is heading, a ring
 * around whichever one is selected, and a name label once you are zoomed in far
 * enough for names to be readable rather than a wall of overlapping text.
 *
 * Layers are added bottom-up: drill-down overlay, ring, then vehicle, then label, then clusters on
 * top — a cluster standing in for many vehicles should never end up hidden
 * behind one of them.
 */
export function setupFleetMapLayers(mapInstance: Map, isDarkMap = true) {
  const paint = fleetPaint(isDarkMap);
  registerVehicleIcons(mapInstance);

  mapInstance.addSource(SOURCE_ID, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
    cluster: true,
    clusterMaxZoom: 14,
    clusterRadius: 50,
  });

  // The drill-down's track goes in first, so every marker sits on top of it.
  addOverlayLayers(mapInstance, isDarkMap);

  // Ring under the selected vehicle, so a pick from the table or the list is
  // findable at a glance instead of by comparing coordinates.
  mapInstance.addLayer({
    id: SELECTED_LAYER_ID,
    type: 'circle',
    source: SOURCE_ID,
    filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'selected'], true]],
    paint: {
      'circle-color': paint.medium,
      'circle-opacity': 0.22,
      'circle-radius': 20,
      'circle-stroke-width': 2,
      'circle-stroke-color': paint.medium,
    },
  });

  mapInstance.addLayer({
    id: UNCLUSTERED_LAYER_ID,
    type: 'symbol',
    source: SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    layout: {
      // A vehicle that reported no course gets a dot: rotating an arrow to an
      // arbitrary bearing would state a direction we do not actually know.
      'icon-image': [
        'case',
        ['get', 'hasHeading'],
        ['concat', ARROW_ICON_PREFIX, ['get', 'icon']],
        ['concat', DOT_ICON_PREFIX, ['get', 'icon']],
      ],
      'icon-rotate': ['get', 'heading'],
      // Rotate with the map, not the screen — the arrow means a compass
      // bearing, so it has to keep pointing at it when the map is rotated.
      'icon-rotation-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.75, 12, 1],
    },
  });

  addStateCountLayers(mapInstance, isDarkMap);

  mapInstance.addLayer({
    id: LABEL_LAYER_ID,
    type: 'symbol',
    source: SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    minzoom: LABEL_MIN_ZOOM,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': resolveMapFonts(),
      'text-size': 11,
      'text-offset': [0, 1.4],
      'text-anchor': 'top',
      'text-max-width': 12,
      // Unlike the markers, labels may drop out: overlapping names are worse
      // than missing ones.
      'text-optional': true,
    },
    paint: {
      'text-color': isDarkMap ? '#ffffff' : '#0f172a',
      'text-halo-color': isDarkMap ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.9)',
      'text-halo-width': 1.4,
    },
  });

  mapInstance.addLayer({
    id: CLUSTER_LAYER_ID,
    type: 'circle',
    source: SOURCE_ID,
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': [
        'step',
        ['get', 'point_count'],
        paint.small,
        10,
        paint.medium,
        50,
        paint.large,
      ],
      'circle-radius': ['step', ['get', 'point_count'], 15, 10, 20, 50, 25],
      'circle-stroke-width': 2,
      'circle-stroke-color': paint.ring,
    },
  });

  mapInstance.addLayer({
    id: CLUSTER_COUNT_LAYER_ID,
    type: 'symbol',
    source: SOURCE_ID,
    filter: ['has', 'point_count'],
    layout: {
      'text-field': '{point_count_abbreviated}',
      'text-font': resolveMapFonts(true),
      'text-size': 12,
    },
    paint: { 'text-color': paint.count },
  });
}
