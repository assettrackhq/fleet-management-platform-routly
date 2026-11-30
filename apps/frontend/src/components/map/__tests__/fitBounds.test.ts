import { describe, expect, it, vi } from 'vitest';
import { fitToPoints, hasPointOutsideView } from '../fitBounds';

/**
 * Framing a set of points was written four times, once per map, and the copies
 * disagreed on the case that matters: a single point has no extent, so asking
 * `fitBounds` to frame it zooms to the style's maximum and drops the viewer on
 * a rooftop.
 */

function fakeMap() {
  return {
    easeTo: vi.fn(),
    fitBounds: vi.fn(),
    getBounds: vi.fn(() => ({ contains: ([lng, lat]: [number, number]) => lng < 10 && lat < 10 })),
  };
}

const asMap = (m: ReturnType<typeof fakeMap>) => m as unknown as Parameters<typeof fitToPoints>[0];

describe('fitToPoints', () => {
  it('eases to a sensible zoom for a single point instead of framing it', () => {
    const map = fakeMap();
    expect(fitToPoints(asMap(map), [{ lat: -6.8, lng: 39.2 }], { singleZoom: 12 })).toBe(true);

    expect(map.fitBounds).not.toHaveBeenCalled();
    expect(map.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({ center: [39.2, -6.8], zoom: 12 }),
      undefined
    );
  });

  it('frames several points, never closer than maxZoom', () => {
    const map = fakeMap();
    fitToPoints(
      asMap(map),
      [
        { lat: -6.8, lng: 39.2 },
        { lat: -6.9, lng: 39.4 },
      ],
      { padding: 40, maxZoom: 12 }
    );

    expect(map.easeTo).not.toHaveBeenCalled();
    expect(map.fitBounds).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ padding: 40, maxZoom: 12 }),
      undefined
    );
  });

  it("tags both kinds of move with the caller's event data", () => {
    // The fleet map reads this back to tell its own framing from a drag; a fit
    // that arrived untagged switched auto-fit off the moment it ran.
    const tag = { appCameraMove: true };
    const single = fakeMap();
    fitToPoints(asMap(single), [{ lat: -6.8, lng: 39.2 }], {}, tag);
    expect(single.easeTo).toHaveBeenCalledWith(expect.anything(), tag);

    const several = fakeMap();
    fitToPoints(
      asMap(several),
      [
        { lat: -6.8, lng: 39.2 },
        { lat: -6.9, lng: 39.4 },
      ],
      {},
      tag
    );
    expect(several.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.anything(), tag);
  });

  it('does nothing, and says so, when there is nothing to frame', () => {
    const map = fakeMap();
    expect(fitToPoints(asMap(map), [])).toBe(false);
    expect(fitToPoints(null, [{ lat: 1, lng: 1 }])).toBe(false);
    expect(map.fitBounds).not.toHaveBeenCalled();
  });
});

describe('hasPointOutsideView', () => {
  it('reports a point that has drifted off screen', () => {
    const map = fakeMap();
    expect(hasPointOutsideView(asMap(map), [{ lat: 1, lng: 1 }])).toBe(false);
    expect(
      hasPointOutsideView(asMap(map), [
        { lat: 1, lng: 1 },
        { lat: 50, lng: 50 },
      ])
    ).toBe(true);
  });

  it('is false when there is no map or no points', () => {
    expect(hasPointOutsideView(null, [{ lat: 1, lng: 1 }])).toBe(false);
    expect(hasPointOutsideView(asMap(fakeMap()), [])).toBe(false);
  });
});
