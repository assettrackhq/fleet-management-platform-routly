import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef, useState } from 'react';
import { tuneBasemap } from './basemapPalette';
import { type Camera, readCamera, writeCamera } from './mapCamera';
import { useMapAppearance } from './useMapAppearance';

export { useMapAppearance };

/**
 * Tell MapLibre where its worker is, rather than letting it guess.
 *
 * MapLibre 6 derives the worker URL from the `import.meta.url` of its own
 * bundle and looks for `maplibre-gl-worker.mjs` next to it. That holds when the
 * library is served straight out of `node_modules`; it does not hold here,
 * where Vite pre-bundles it in dev and rolls it into a hashed chunk in the
 * build, neither of which has the worker file beside it. The request 404s, no
 * worker ever starts, and MapLibre does not treat that as an error.
 *
 * What it looks like is a map that works: the container sizes itself, WebGL
 * comes up, controls draw, and raster basemaps appear because the browser
 * decodes those on the main thread. Everything the worker is responsible for —
 * GeoJSON, vector tiles, clustering, symbols — silently produces nothing, so
 * the fleet layer holds a source with no features and the map shows an empty
 * city.
 *
 * `?worker&url` hands the job to Vite, which bundles the worker with its own
 * `maplibre-gl-shared.mjs` import resolved and returns a URL that exists in
 * both dev and the build.
 */
maplibregl.setWorkerUrl(maplibreWorkerUrl);

/**
 * One MapLibre instance, wired to the app.
 *
 * Seven screens each built their own: the same twenty-five lines resolving the
 * user's style preference against the theme, constructing the map, flipping an
 * `isLoaded` flag on the load event and tearing it down again. They had already
 * drifted — only the fleet map watched its container for resizes, so a map in a
 * panel that changed width stayed the old size until something else nudged it,
 * and three of them added MapLibre's stock zoom widget while the fourth used
 * the app's own controls.
 *
 * The map is rebuilt when the basemap changes, because a style swap has to
 * re-add every source and layer the caller owns; `onLoad` runs on each build.
 */

export interface UseMapInstanceOptions {
  center?: [number, number];
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  /** False for a still preview — no dragging, no scroll-zoom. */
  interactive?: boolean;
  /** MapLibre types this as `false | options`, not a boolean. */
  attributionControl?: false | maplibregl.AttributionControlOptions;
  renderWorldCopies?: boolean;
  /** Add sources and layers here; it runs on `load`, before `isLoaded` flips. */
  onLoad?: (map: maplibregl.Map) => void;
  /**
   * Remember this map's camera between visits, under this key.
   *
   * The fleet map opens at a fixed default and then frames the fleet once the
   * vehicles arrive. On the first ever visit that is unavoidable, but on every
   * visit after it the answer is already known, and without this the viewer
   * watched the map load a continent they do not operate in and fly away from
   * it. Leave unset for a map that always frames something specific, like one
   * trip, where a remembered camera would be wrong.
   */
  persistKey?: string;
}

export function useMapInstance({
  center = [0, 0],
  zoom = 2,
  minZoom = 1.5,
  maxZoom,
  interactive = true,
  attributionControl = false as false | maplibregl.AttributionControlOptions,
  renderWorldCopies = false,
  onLoad,
  persistKey,
}: UseMapInstanceOptions = {}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  // Seeded from the last visit, so a rebuild and a reload both resume the view
  // rather than starting over at the default.
  const cameraRef = useRef<Camera | null>(readCamera(persistKey));
  const { mapStyle, isDarkMap } = useMapAppearance();
  // The basemap the current instance has loaded. A boolean stayed `true` through
  // the render that switches it, while `mapRef` already held the new instance:
  // callers' effects then hit `addSource` mid-load ("Style is not done loading").
  const [loadedStyle, setLoadedStyle] = useState<typeof mapStyle | null>(null);
  const isLoaded = loadedStyle === mapStyle;

  // Read through a ref: a caller that passes an inline function would otherwise
  // tear the map down and rebuild it on every render of its parent.
  const onLoadRef = useRef(onLoad);
  useEffect(() => {
    onLoadRef.current = onLoad;
  }, [onLoad]);

  // The view options are the *initial* camera; changing them later should move
  // the map, not rebuild it, which is the caller's business.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new basemap rebuilds the instance.
  useEffect(() => {
    if (!containerRef.current) return;

    // Changing the basemap builds a new instance, so the camera is carried
    // across: without this, switching to satellite threw the viewer back to the
    // default centre, which can be a continent away from the fleet.
    const previous = cameraRef.current;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: mapStyle,
      center: previous?.center ?? center,
      zoom: previous?.zoom ?? zoom,
      bearing: previous?.bearing ?? 0,
      pitch: previous?.pitch ?? 0,
      minZoom,
      maxZoom,
      interactive,
      attributionControl,
      renderWorldCopies,
    });
    mapRef.current = map;

    map.on('style.load', () => tuneBasemap(map, mapStyle));

    map.on('load', () => {
      onLoadRef.current?.(map);
      setLoadedStyle(mapStyle);
    });

    map.on('moveend', () => {
      const camera: Camera = {
        center: map.getCenter().toArray() as [number, number],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      };
      cameraRef.current = camera;
      writeCamera(persistKey, camera);
    });

    const rememberCamera = () => {
      const { lng, lat } = map.getCenter();
      cameraRef.current = {
        center: [lng, lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      };
    };
    map.on('moveend', rememberCamera);

    return () => {
      map.off('moveend', rememberCamera);
      map.remove();
      mapRef.current = null;
      setLoadedStyle(null);
    };
  }, [mapStyle]);

  // A map whose container changed size keeps rendering at the old one until it
  // is told otherwise — panels, drawers and fullscreen all do this.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Resizing clears the canvas and MapLibre only paints it again on the next
    // frame, so every step of the rail's width transition flashed an empty map.
    // Redrawing in the same callback, before the browser paints, keeps it whole.
    const observer = new ResizeObserver(() => {
      mapRef.current?.resize();
      mapRef.current?.redraw();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return { containerRef, mapRef, isLoaded, isDarkMap };
}
