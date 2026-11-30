import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchAddress } from '../geocoder';

/**
 * Address search, without OpenStreetMap.
 *
 * Nominatim is somebody else's server, so the transport is a stub here. What
 * is asserted is the contract the search box relies on: results mapped to the
 * shape the map draws, and anything else — a refusal, an abort, garbage —
 * answered as an empty list rather than thrown into the box.
 */

afterEach(() => {
  vi.unstubAllGlobals();
});

const nominatim = (body: unknown, ok = true) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok,
      status: ok ? 200 : 429,
      json: async () => body,
    }))
  );

describe('searchAddress', () => {
  it('maps display names and string coordinates', async () => {
    nominatim([{ display_name: 'Depot, Warsaw, Poland', lat: '52.23', lon: '21.01' }]);
    expect(await searchAddress('depot')).toEqual([
      { name: 'Depot', displayName: 'Depot, Warsaw, Poland', lat: 52.23, lon: 21.01 },
    ]);
  });

  it('answers [] for a refusal, an abort and garbage', async () => {
    nominatim([], false);
    expect(await searchAddress('depot')).toEqual([]);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw Object.assign(new Error('aborted'), { name: 'AbortError' });
      })
    );
    expect(await searchAddress('depot')).toEqual([]);

    nominatim({ not: 'a list' });
    expect(await searchAddress('depot')).toEqual([]);

    nominatim([{ display_name: 'Nowhere', lat: 'far', lon: 'away' }]);
    expect(await searchAddress('depot')).toEqual([]);
  });
});
