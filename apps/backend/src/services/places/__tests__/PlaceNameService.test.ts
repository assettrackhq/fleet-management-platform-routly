import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { PlaceNameService } from '../PlaceNameService.js';

/**
 * A position has more than one true name. These are the rules for picking the
 * useful one: an operator asked where a truck is does not want the street the
 * geocoder found, and does not want the region either — they want the depot.
 */

interface FakeGeofence {
  id: string;
  name: string;
  type: 'CIRCLE' | 'POLYGON';
  geometry: unknown;
  centerLat: number | null;
  centerLon: number | null;
  radius: number | null;
  category: string;
}

function circle(
  id: string,
  name: string,
  category: string,
  radius: number,
  at: [number, number] = [59.33, 18.06]
): FakeGeofence {
  return {
    id,
    name,
    type: 'CIRCLE',
    geometry: null,
    centerLat: at[0],
    centerLon: at[1],
    radius,
    category,
  };
}

function makeFastify(geofences: FakeGeofence[], cachedAddress: string | null = null) {
  return {
    prisma: { geofence: { findMany: vi.fn().mockResolvedValue(geofences) } },
    geocoding: { lookupCachedAddress: vi.fn().mockResolvedValue(cachedAddress) },
  } as unknown as FastifyInstance;
}

const AT_DEPOT = { lat: 59.33, lon: 18.06 };
const FAR_AWAY = { lat: -33.86, lon: 151.2 };

describe('PlaceNameService', () => {
  it('names a position after the geofence containing it', async () => {
    const service = new PlaceNameService(
      makeFastify([circle('g1', 'Stockholm depot', 'DEPOT', 200)])
    );

    expect(await service.resolve('org-1', AT_DEPOT)).toEqual({
      label: 'Stockholm depot',
      source: 'geofence',
      geofenceId: 'g1',
    });
  });

  it('prefers a named place to the area it sits inside', async () => {
    // The depot is inside the territory; both contain the point.
    const service = new PlaceNameService(
      makeFastify([
        circle('area', 'Nordics', 'TERRITORY', 500_000),
        circle('depot', 'Stockholm depot', 'DEPOT', 200),
      ])
    );

    const place = await service.resolve('org-1', AT_DEPOT);

    expect(place?.label).toBe('Stockholm depot');
  });

  it('prefers the smaller of two places of the same kind', async () => {
    const service = new PlaceNameService(
      makeFastify([
        circle('yard', 'Yard', 'DEPOT', 5_000),
        circle('bay', 'Loading bay 3', 'DEPOT', 30),
      ])
    );

    expect((await service.resolve('org-1', AT_DEPOT))?.label).toBe('Loading bay 3');
  });

  it('falls back to a cached address outside every geofence', async () => {
    const service = new PlaceNameService(
      makeFastify([circle('g1', 'Depot', 'DEPOT', 200)], 'Kungsgatan 12')
    );

    expect(await service.resolve('org-1', FAR_AWAY)).toEqual({
      label: 'Kungsgatan 12',
      source: 'address',
    });
  });

  it('returns nothing rather than guessing when the address is not cached', async () => {
    const service = new PlaceNameService(makeFastify([], null));

    expect(await service.resolve('org-1', FAR_AWAY)).toBeNull();
  });

  it('never calls a geocoding provider for a position inside a geofence', async () => {
    const fastify = makeFastify([circle('g1', 'Depot', 'DEPOT', 200)], 'Kungsgatan 12');
    const service = new PlaceNameService(fastify);

    await service.resolve('org-1', AT_DEPOT);

    expect(fastify.geocoding.lookupCachedAddress).not.toHaveBeenCalled();
  });

  it('loads the geofences once for a whole batch', async () => {
    const fastify = makeFastify([circle('g1', 'Depot', 'DEPOT', 200)]);
    const service = new PlaceNameService(fastify);

    await service.resolveMany('org-1', [AT_DEPOT, AT_DEPOT, AT_DEPOT]);

    expect(fastify.prisma.geofence.findMany).toHaveBeenCalledTimes(1);
  });

  it('keeps the batch aligned, blanks included', async () => {
    const service = new PlaceNameService(makeFastify([circle('g1', 'Depot', 'DEPOT', 200)]));

    const places = await service.resolveMany('org-1', [AT_DEPOT, null, FAR_AWAY]);

    expect(places.map((p) => p?.label ?? null)).toEqual(['Depot', null, null]);
  });

  it('survives a geocoding cache that throws', async () => {
    const fastify = makeFastify([]);
    vi.mocked(fastify.geocoding.lookupCachedAddress).mockRejectedValue(new Error('redis down'));

    const service = new PlaceNameService(fastify);

    await expect(service.resolve('org-1', FAR_AWAY)).resolves.toBeNull();
  });
});
