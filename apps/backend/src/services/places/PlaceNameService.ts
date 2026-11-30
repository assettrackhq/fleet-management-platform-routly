import type { GeofenceCategory } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { haversineDistance, isPointInGeofence } from 'fleet-telematics-analytics';

export interface Point {
  lat: number;
  lon: number;
}

export interface PlaceName {
  label: string;
  /** Where the name came from, so a UI can style or trust it differently. */
  source: 'geofence' | 'address';
  geofenceId?: string;
}

interface GeofenceRow {
  id: string;
  name: string;
  type: 'CIRCLE' | 'POLYGON';
  geometry: unknown;
  centerLat: number | null;
  centerLon: number | null;
  radius: number | null;
  category: GeofenceCategory;
}

/**
 * Named places rank above unnamed areas: a truck at the Stockholm depot is
 * standing in the Nordics territory too, and "Stockholm depot" is the useful
 * half of that sentence.
 */
const POI_CATEGORIES = new Set<GeofenceCategory>([
  'DEPOT',
  'WAREHOUSE',
  'CUSTOMER',
  'WORK_SITE',
  'GAS_STATION',
  'SERVICE_CENTER',
  'REST_AREA',
]);

/**
 * What to call a position.
 *
 * A raw address is what the reverse geocoder produces, and it is the wrong
 * answer whenever the fleet has already named the place: an operator does not
 * think of a vehicle as being at "Kungsgatan 12" but at the depot. The geofence
 * name wins where there is one; the geocoded address is the fallback.
 *
 * The geofence half is computed here, per request, against the organisation's
 * active geofences — the same point-in-geofence test the events engine uses, so
 * the name on a map dot and the name in an entry event cannot disagree.
 *
 * The address half is read from the geocoding cache only. `GeocodingService`
 * geocodes on a rate-limited queue because Nominatim allows one request per
 * second; asking it inline would mean a fleet of five hundred vehicles issuing
 * five hundred throttled lookups to paint one screen. An address that has not
 * been geocoded yet resolves to `null`, and the caller shows coordinates —
 * which is what the fleet table did for every position before this existed.
 *
 * note: trips already store `startAddress`/`endAddress`, so their addresses are
 * always available; only live positions depend on the cache being warm.
 */
export class PlaceNameService {
  constructor(private readonly fastify: FastifyInstance) {}

  /** One point. Prefer `resolveMany` — it loads the geofences once. */
  async resolve(organizationId: string, point: Point): Promise<PlaceName | null> {
    const [name] = await this.resolveMany(organizationId, [point]);
    return name ?? null;
  }

  /**
   * Resolves a batch, in the order given. `null` where the position is unknown
   * and nothing has named it.
   */
  async resolveMany(
    organizationId: string,
    points: Array<Point | null | undefined>
  ): Promise<Array<PlaceName | null>> {
    if (points.length === 0) return [];

    const geofences = await this.loadGeofences(organizationId);

    return Promise.all(
      points.map(async (point) => {
        if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return null;

        const geofence = pickMostSpecific(
          geofences.filter((candidate) => isPointInGeofence(point.lat, point.lon, candidate))
        );
        if (geofence) {
          return { label: geofence.name, source: 'geofence' as const, geofenceId: geofence.id };
        }

        const address = await this.cachedAddress(point);
        return address ? { label: address, source: 'address' as const } : null;
      })
    );
  }

  private async loadGeofences(organizationId: string): Promise<GeofenceRow[]> {
    return this.fastify.prisma.geofence.findMany({
      where: { organizationId, isActive: true },
      select: {
        id: true,
        name: true,
        type: true,
        geometry: true,
        centerLat: true,
        centerLon: true,
        radius: true,
        category: true,
      },
    });
  }

  private async cachedAddress(point: Point): Promise<string | null> {
    try {
      return await this.fastify.geocoding.lookupCachedAddress(point.lat, point.lon);
    } catch {
      // A missing name is a blank cell; it must never fail the request that
      // was really about where the fleet is.
      return null;
    }
  }
}

/**
 * The most specific of the geofences containing a point: a named place before
 * an area, then the smaller of two of a kind. Ties fall to the first, which is
 * stable because the query orders by nothing in particular but returns the same
 * rows either way — a name that flickers between two polls would be worse than
 * either answer.
 */
function pickMostSpecific(matches: GeofenceRow[]): GeofenceRow | null {
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  return [...matches].sort((a, b) => {
    const byKind = Number(POI_CATEGORIES.has(b.category)) - Number(POI_CATEGORIES.has(a.category));
    if (byKind !== 0) return byKind;
    return approximateSize(a) - approximateSize(b);
  })[0];
}

/** Rough extent in metres — enough to order two geofences, not to measure one. */
function approximateSize(geofence: GeofenceRow): number {
  if (geofence.type === 'CIRCLE') return geofence.radius ?? Number.POSITIVE_INFINITY;

  const ring = (geofence.geometry as { coordinates?: [number, number][][] } | null)
    ?.coordinates?.[0];
  if (!ring || ring.length === 0) return Number.POSITIVE_INFINITY;

  const lons = ring.map(([lon]) => lon);
  const lats = ring.map(([, lat]) => lat);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);

  return haversineDistance(minLat, minLon, maxLat, maxLon);
}
