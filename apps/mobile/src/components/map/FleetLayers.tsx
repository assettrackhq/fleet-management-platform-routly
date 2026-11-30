import type { FleetLayersProps } from './types';

/**
 * The fleet map's layers, as the web build draws them — which is to say, not
 * at all.
 *
 * Layers are MapLibre native views; on web there is no map to hang them on,
 * and importing the native file would pull `@maplibre/maplibre-react-native`
 * into a bundle with no native module to load. Metro picks
 * `FleetLayers.native.tsx` on iOS and Android and this file on web, so the
 * shared `import './FleetLayers'` in `FleetMap.native.tsx` never reaches the
 * native bindings from the web build. The same split `FleetMap` uses. The web
 * map itself is `WebMapFallback`, drawn by `FleetMap.tsx`.
 */
export function FleetLayers(_props: FleetLayersProps): null {
  return null;
}
