import { GEOCODER_LIMIT, GEOCODER_URL } from '@/lib/constants';
import { logApi } from './transport';

export interface GeocodeResult {
  name: string;
  displayName: string;
  lat: number;
  lon: number;
}

/**
 * Address search through Nominatim (OpenStreetMap) — free, no API key.
 *
 * This lives in `lib/api` rather than in the search box so the external call
 * gets the same treatment as every other request: a shared URL and limit,
 * response validation, and transport-level logging. What it deliberately does
 * not get is the session: `authFetch` would attach the bearer token to
 * somebody else's server. Plain `fetch` with an explicit language header is
 * the whole transport here, and the caller keeps its own abort handling.
 */
export async function searchAddress(
  query: string,
  init?: { signal?: AbortSignal }
): Promise<GeocodeResult[]> {
  const url = `${GEOCODER_URL}?format=json&q=${encodeURIComponent(query)}&limit=${GEOCODER_LIMIT}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { 'Accept-Language': 'en' },
      signal: init?.signal,
    });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return [];
    logApi.error('Geocoder request failed:', error);
    return [];
  }
  if (!response.ok) {
    logApi.error(`Geocoder request failed (${response.status})`);
    return [];
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    logApi.error('Geocoder answered what was not JSON:', error);
    return [];
  }
  if (!Array.isArray(data)) {
    logApi.error('Geocoder answered a shape with no list in it');
    return [];
  }
  const results: GeocodeResult[] = [];
  for (const item of data) {
    if (typeof item !== 'object' || item === null) continue;
    const { display_name: displayName, lat, lon } = item as Record<string, unknown>;
    const parsedLat = typeof lat === 'string' ? parseFloat(lat) : NaN;
    const parsedLon = typeof lon === 'string' ? parseFloat(lon) : NaN;
    if (
      typeof displayName !== 'string' ||
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLon)
    ) {
      continue;
    }
    results.push({
      name: displayName.split(',')[0],
      displayName,
      lat: parsedLat,
      lon: parsedLon,
    });
  }
  return results;
}
