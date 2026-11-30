import type { LngLatBounds } from '@maplibre/maplibre-react-native';
import { hasFix } from '@/lib/vehicle';
import type { TrackPoint, Vehicle } from '@/types';

/**
 * The boxes the camera is fitted to.
 *
 * In MapLibre's own order since v11 — `[west, south, east, north]`, flat, as
 * GeoJSON writes a bounding box — rather than the `ne`/`sw` corner pair v10
 * took. Built in that shape here so nothing between this file and the camera
 * has to reorder four numbers, which is where a swapped latitude hides.
 *
 * No box is ever allowed to collapse to a point. One vehicle — or several
 * parked on top of each other — produces a zero-width box, and fitting a
 * camera to that asks for infinite zoom, which MapLibre answers by throwing
 * from C++ and taking the process with it.
 */
const MIN_SPAN_DEGREES = 0.002; // Roughly 200 metres.

/** Widened to `MIN_SPAN_DEGREES` on either axis that would otherwise collapse. */
function boundsAround(lons: number[], lats: number[]): LngLatBounds | null {
  if (lons.length === 0) return null;
  if (!lons.every(Number.isFinite) || !lats.every(Number.isFinite)) return null;

  const pad = (min: number, max: number): [number, number] => {
    if (max - min >= MIN_SPAN_DEGREES) return [min, max];
    const centre = (min + max) / 2;
    return [centre - MIN_SPAN_DEGREES / 2, centre + MIN_SPAN_DEGREES / 2];
  };

  const [west, east] = pad(Math.min(...lons), Math.max(...lons));
  const [south, north] = pad(Math.min(...lats), Math.max(...lats));
  return [west, south, east, north];
}

/** The box that holds every located vehicle. */
export function boundsOf(vehicles: Vehicle[]): LngLatBounds | null {
  const located = vehicles.filter((vehicle) => hasFix(vehicle.lastPosition));
  if (located.length === 0) return null;

  return boundsAround(
    located.map((vehicle) => vehicle.lastPosition!.lon),
    located.map((vehicle) => vehicle.lastPosition!.lat)
  );
}

/**
 * The box that holds a whole track.
 *
 * A trip's map was framed on the track's *first point* at a fixed zoom, so what
 * the camera showed had nothing to do with how far the vehicle went: a 4.5 km
 * run filled a tenth of the card, off to one side, and a 170 m one was a dot on
 * an empty map. The route is what the screen is about, so the route is what the
 * camera is given.
 */
export function boundsOfTrack(track?: Pick<TrackPoint, 'lat' | 'lon'>[]): LngLatBounds | null {
  if (!track || track.length === 0) return null;
  const usable = track.filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lon));
  if (usable.length === 0) return null;

  return boundsAround(
    usable.map((point) => point.lon),
    usable.map((point) => point.lat)
  );
}

/**
 * A box with area, centred on a point.
 *
 * Never a single coordinate: MapLibre throws on a zero-area bounds, and a
 * throw from its C++ takes the process with it. See `useMapCamera`.
 */
export function boxAround(lat: number, lon: number, span: number): LngLatBounds {
  const half = Math.max(span, MIN_SPAN_DEGREES) / 2;
  return [lon - half, lat - half, lon + half, lat + half];
}
