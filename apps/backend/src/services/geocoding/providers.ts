import type { GeocodingProvider } from './types.js';

const USER_AGENT = 'Routly Fleet Management (contact@routly.app)';

export class GeocodingError extends Error {
  constructor(
    message: string,
    public retryable: boolean
  ) {
    super(message);
    this.name = 'GeocodingError';
  }
}

export interface ProviderConfig {
  nominatimUrl?: string;
  photonUrl?: string;
  requestTimeoutMs: number;
}

export async function reverseGeocode(
  lat: number,
  lon: number,
  provider: GeocodingProvider,
  config: ProviderConfig
): Promise<string | null> {
  if (provider === 'photon') {
    return reverseGeocodePhoton(lat, lon, config);
  }
  return reverseGeocodeNominatim(lat, lon, config);
}

async function reverseGeocodeNominatim(
  lat: number,
  lon: number,
  config: ProviderConfig
): Promise<string | null> {
  const baseUrl = config.nominatimUrl ?? 'https://nominatim.openstreetmap.org';
  const url = `${baseUrl}/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`;

  const response = await fetchWithTimeout(url, config.requestTimeoutMs);

  if (!response.ok) {
    const retryable = response.status === 429 || response.status >= 500;
    throw new GeocodingError(`Geocoding failed with status ${response.status}`, retryable);
  }

  const data = (await response.json()) as NominatimResponse;
  return formatNominatimAddress(data);
}

async function reverseGeocodePhoton(
  lat: number,
  lon: number,
  config: ProviderConfig
): Promise<string | null> {
  const baseUrl = config.photonUrl ?? 'https://photon.komoot.io';
  const url = `${baseUrl}/reverse?lat=${lat}&lon=${lon}&lang=en`;

  const response = await fetchWithTimeout(url, config.requestTimeoutMs);

  if (!response.ok) {
    const retryable = response.status === 429 || response.status >= 500;
    throw new GeocodingError(`Geocoding failed with status ${response.status}`, retryable);
  }

  const data = (await response.json()) as PhotonResponse;
  const properties = data.features?.[0]?.properties;
  if (!properties) return null;
  return formatPhotonAddress(properties);
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'en',
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new GeocodingError('Geocoding request timed out', true);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

interface NominatimResponse {
  display_name?: string;
  address?: {
    road?: string;
    house_number?: string;
    city?: string;
    town?: string;
    village?: string;
    suburb?: string;
  };
}

interface PhotonResponse {
  features?: Array<{
    properties?: PhotonProperties;
  }>;
}

interface PhotonProperties {
  name?: string;
  street?: string;
  housenumber?: string;
  city?: string;
  town?: string;
  village?: string;
  district?: string;
  state?: string;
  country?: string;
  postcode?: string;
}

function formatNominatimAddress(data: NominatimResponse): string | null {
  if (!data.address) return data.display_name || null;

  const addr = data.address;
  const parts: string[] = [];

  if (addr.road) {
    parts.push(addr.house_number ? `${addr.road} ${addr.house_number}` : addr.road);
  }

  const locality = addr.city || addr.town || addr.village;
  if (locality) parts.push(locality);
  else if (addr.suburb) parts.push(addr.suburb);

  return parts.length > 0 ? parts.join(', ') : data.display_name || null;
}

function formatPhotonAddress(properties: PhotonProperties): string | null {
  const parts: string[] = [];
  const street = properties.street || properties.name;

  if (street) {
    parts.push(properties.housenumber ? `${street} ${properties.housenumber}` : street);
  }

  const locality = properties.city || properties.town || properties.village || properties.district;
  if (locality) parts.push(locality);
  if (!locality && properties.state) parts.push(properties.state);

  if (parts.length === 0 && properties.postcode) {
    parts.push(properties.postcode);
  }

  return parts.length > 0 ? parts.join(', ') : null;
}
