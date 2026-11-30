import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { fetchExternalJson } from '@/lib/api';
import { BASEMAP_URLS, tuneStyle } from './basemap';

/**
 * The basemap for the current theme, as something `Map` can draw.
 *
 * OpenFreeMap's style is downloaded once per theme, repainted (see
 * `basemap.ts`) and kept for the life of the process, so the second map — the
 * vehicle screen's, the trip's — opens on it at once. Until it arrives this
 * answers `null` and the map holds off rather than drawing the stock colours
 * and then swapping them.
 *
 * A download that fails falls back to the style's URL, untuned: the stock
 * colours are a worse map, but a map, and MapLibre's own cache may still have
 * it when the network does not.
 *
 * With a MapTiler key the reader asked for MapTiler's cartography, which is
 * drawn as it comes.
 */

type Basemap = string | StyleSpecification;

const resolved = new Map<string, StyleSpecification>();
const pending = new Map<string, Promise<StyleSpecification | null>>();

function load(url: string, isDark: boolean): Promise<StyleSpecification | null> {
  const inFlight = pending.get(url);
  if (inFlight) return inFlight;

  const request = fetchExternalJson<StyleSpecification>(url)
    .then((style) => {
      if (!style) return null;
      const tuned = tuneStyle(style, isDark);
      resolved.set(url, tuned);
      return tuned;
    })
    .catch(() => null)
    // Forgotten either way: a success is in `resolved`, and a failure should
    // be tried again by the next map rather than remembered.
    .finally(() => pending.delete(url));

  pending.set(url, request);
  return request;
}

function mapTilerUrl(isDark: boolean): string | null {
  const key = process.env.EXPO_PUBLIC_MAPTILER_KEY;
  if (!key) return null;
  const variant = isDark ? 'streets-v2-dark' : 'streets-v2';
  return `https://api.maptiler.com/maps/${variant}/style.json?key=${key}`;
}

export function useBasemapStyle(isDark: boolean): Basemap | null {
  const url = isDark ? BASEMAP_URLS.dark : BASEMAP_URLS.light;
  const external = mapTilerUrl(isDark);
  const [style, setStyle] = useState<Basemap | null>(() => external ?? resolved.get(url) ?? null);

  useEffect(() => {
    if (external) {
      setStyle(external);
      return;
    }
    const cached = resolved.get(url);
    if (cached) {
      setStyle(cached);
      return;
    }

    // The previous theme's style stays up until this one lands, so switching
    // appearance repaints the map rather than blanking it.
    let isCurrent = true;
    void load(url, isDark).then((tuned) => {
      if (isCurrent) setStyle(tuned ?? url);
    });
    return () => {
      isCurrent = false;
    };
  }, [url, isDark, external]);

  return style;
}
