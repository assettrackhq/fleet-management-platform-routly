import type { CameraBoundsStop, LngLatBounds, ViewPadding } from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hasFix } from '@/lib/vehicle';
import type { TrackPoint, Vehicle } from '@/types';
import { boundsOf, boundsOfTrack, boxAround } from './bounds';
import type { MapRegion } from './types';

/**
 * Where the map is looking.
 *
 * The camera is driven by props rather than through its ref, and that is the
 * whole of why the fleet map opens on the fleet and not on a view of the world. MapLibre's
 * native camera only acts on an imperative call once it has been attached to a
 * map view; before that, `fitBounds` is accepted, dropped and not reported. The
 * `Camera` element is a child of `Map`, and `Map` renders its children only
 * after its own first layout — so the framing fired into the gap and the camera
 * never heard about it. Nothing retried, because the hook had already recorded
 * that it had framed. A stop passed as a prop cannot be lost that way: the
 * native side keeps it and applies it at its first layout, and again whenever
 * the values change.
 *
 * Everything here is a bounds, including the cases that are really "centre on
 * this one point". MapLibre answers a zero-area box by throwing from C++, which
 * aborts the process rather than surfacing an error JavaScript could catch, so
 * `bounds.ts` never lets a box collapse and nothing else needs to think about
 * it.
 *
 * Framing respects `bottomInset`. A map with a sheet over the lower two thirds
 * of it that frames into the whole viewport puts most of the fleet behind the
 * sheet, which looks exactly like a map that failed to find anything.
 *
 * Two rules, and the order between them is the whole of it. A selected vehicle
 * wins: the screen was opened to look at that one. Otherwise the fleet is
 * framed once, the first time positions arrive — the fleet screen's whole point
 * is the map, and a fixed region would show a stretch of sea a
 * thousand kilometres from anything in the list below it.
 *
 * Framing happens once rather than on every refresh, because a camera that
 * re-frames every thirty seconds takes the map away from whoever was reading
 * it.
 */

export type CameraStop = CameraBoundsStop & { padding: ViewPadding };

/** Roughly what a zoom level shows across, in degrees of longitude. */
function spanForZoom(zoom: number): number {
  return 360 / 2 ** Math.max(1, zoom);
}

/**
 * Whether two stops ask for the same thing.
 *
 * The selected-vehicle rule re-runs whenever the vehicle list is rebuilt, which
 * is every poll, and a fresh object each time would be a prop change the native
 * side has to compare field by field. Answering here is cheaper and keeps the
 * camera out of React's render path when nothing moved.
 */
function isSameStop(a: CameraStop | undefined, b: CameraStop): boolean {
  return (
    a !== undefined &&
    a.duration === b.duration &&
    a.padding.bottom === b.padding.bottom &&
    a.bounds.every((value, index) => value === b.bounds[index])
  );
}

export function useMapCamera(
  vehicles: Vehicle[],
  located: Vehicle[],
  selectedVehicleId?: string,
  initialRegion?: MapRegion,
  bottomInset = 0,
  /**
   * The route the map is drawing, if it is drawing one. A screen showing a
   * track is about the track, so it is framed on the track rather than on a
   * region somebody guessed a zoom for.
   */
  track?: Pick<TrackPoint, 'lat' | 'lon'>[]
) {
  const [stop, setStop] = useState<CameraStop | undefined>();
  const hasFramed = useRef(false);
  /** Whether the framing that stands was made from a route, not a region. */
  const hasFramedRoute = useRef(false);

  const padding = useMemo<ViewPadding>(
    () => ({ top: 40, right: 40, bottom: Math.round(bottomInset) + 40, left: 40 }),
    [bottomInset]
  );

  /**
   * v11 defaults a fit to a two-second `fly`, which arcs out and back in; a
   * fleet map moving between two nearby vans wants a short ease. A jump is a
   * jump — no easing at all.
   */
  const fitBounds = useCallback(
    (bounds: LngLatBounds, duration: number) => {
      const next: CameraStop = {
        bounds,
        padding,
        duration,
        easing: duration > 0 ? 'ease' : undefined,
      };
      setStop((current) => (isSameStop(current, next) ? current : next));
    },
    [padding]
  );

  const frameOn = useCallback(
    (lat: number, lon: number, span: number, duration = 500) => {
      fitBounds(boxAround(lat, lon, span), duration);
    },
    [fitBounds]
  );

  const fitToVehicles = useCallback(() => {
    if (located.length === 1) {
      const position = located[0].lastPosition!;
      frameOn(position.lat, position.lon, spanForZoom(14));
      return;
    }
    const bounds = boundsOf(located);
    if (bounds) fitBounds(bounds, 500);
  }, [located, frameOn, fitBounds]);

  /**
   * The opening view.
   *
   * A track wins over a named region. The trip screen passed the first point of
   * the route and a zoom of 12, which framed a fixed box around the *start*
   * rather than the route — so the line sat off to one side filling a tenth of
   * the card, whatever distance it covered. A screen that names a region and
   * draws no track still gets what it asked for.
   *
   * The route may arrive after the region: a vehicle screen loads its position
   * and its day's track as two queries, in whichever order they answer. So a
   * region-framed map still yields to the first route that turns up, and only
   * then stops moving. Without that the framing depended on which request won,
   * which is the kind of behaviour that looks fine every time you test it.
   */
  useEffect(() => {
    if (hasFramedRoute.current) return;

    const route = boundsOfTrack(track);
    if (route) {
      hasFramed.current = true;
      hasFramedRoute.current = true;
      fitBounds(route, 0);
      return;
    }

    if (hasFramed.current || !initialRegion) return;
    hasFramed.current = true;
    frameOn(initialRegion.latitude, initialRegion.longitude, spanForZoom(initialRegion.zoom), 0);
  }, [initialRegion, track, frameOn, fitBounds]);

  useEffect(() => {
    if (hasFramed.current || initialRegion || selectedVehicleId) return;
    if (located.length === 0) return;
    hasFramed.current = true;
    fitToVehicles();
  }, [located, initialRegion, selectedVehicleId, fitToVehicles]);

  useEffect(() => {
    if (!selectedVehicleId) return;
    const vehicle = vehicles.find((item) => item.id === selectedVehicleId);
    if (!hasFix(vehicle?.lastPosition)) return;
    frameOn(vehicle!.lastPosition!.lat, vehicle!.lastPosition!.lon, spanForZoom(15));
  }, [selectedVehicleId, vehicles, frameOn]);

  return { stop, fitToVehicles, frameOn };
}
