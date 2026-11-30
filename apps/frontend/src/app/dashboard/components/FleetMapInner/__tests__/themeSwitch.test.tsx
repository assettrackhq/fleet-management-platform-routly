import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapOverlay } from '../useMapOverlay';

/**
 * A stand-in for MapLibre that keeps the one rule the live map broke: until a
 * style has loaded, `addSource` and `addLayer` throw, exactly as MapLibre does.
 */
const fake = vi.hoisted(() => {
  type Handler = (...args: unknown[]) => void;
  class FakeSource {
    data: unknown = null;
    setData(data: unknown) {
      this.data = data;
    }
  }
  class FakeMap {
    static instances: FakeMap[] = [];
    styleLoaded = false;
    removed = false;
    sources = new Map<string, FakeSource>();
    layers = new Set<string>();
    handlers = new Map<string, Handler[]>();
    constructor() {
      FakeMap.instances.push(this);
    }
    private checkLoaded() {
      if (!this.styleLoaded) throw new Error('Style is not done loading.');
    }
    isStyleLoaded() {
      return this.styleLoaded;
    }
    addSource(id: string) {
      this.checkLoaded();
      this.sources.set(id, new FakeSource());
    }
    addLayer(layer: { id: string }) {
      this.checkLoaded();
      this.layers.add(layer.id);
    }
    getSource(id: string) {
      return this.sources.get(id);
    }
    getLayer(id: string) {
      return this.layers.has(id) ? { id } : undefined;
    }
    on(event: string, ...rest: unknown[]) {
      const handler = rest.at(-1) as Handler;
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
      return this;
    }
    off() {
      return this;
    }
    /** What MapLibre does once the style and its first tiles are in. */
    finishLoading() {
      this.styleLoaded = true;
      for (const h of this.handlers.get('style.load') ?? []) h();
      for (const h of this.handlers.get('load') ?? []) h();
    }
    remove() {
      this.removed = true;
    }
    hasImage() {
      return false;
    }
    addImage() {}
    getCenter() {
      return { lng: 0, lat: 0, toArray: () => [0, 0] };
    }
    getZoom() {
      return 2;
    }
    getBearing() {
      return 0;
    }
    getPitch() {
      return 0;
    }
    getBounds() {
      return { contains: () => true };
    }
    getCanvas() {
      return document.createElement('canvas');
    }
    queryRenderedFeatures() {
      return [];
    }
    getStyle() {
      return { layers: [] };
    }
    resize() {}
    redraw() {}
    easeTo() {}
    flyTo() {}
    fitBounds() {}
    jumpTo() {}
  }
  class FakePopup {
    remove() {
      return this;
    }
  }
  class FakeBounds {
    extend() {
      return this;
    }
  }
  return { FakeMap, FakePopup, FakeBounds, theme: { current: 'light' as 'light' | 'dark' } };
});

vi.mock('maplibre-gl', () => ({
  Map: fake.FakeMap,
  Popup: fake.FakePopup,
  LngLatBounds: fake.FakeBounds,
  setWorkerUrl: () => {},
}));
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: '' }));
vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ resolvedTheme: fake.theme.current }),
}));
vi.mock('@/hooks/useUserPreferences', () => ({
  useUserPreferences: () => ({ data: undefined }),
  useUpdateUserPreferences: () => ({ mutate: () => {} }),
}));

const { default: FleetMapInner } = await import('../FleetMapInner');

const OVERLAY: MapOverlay = {
  track: [
    { lat: 59.33, lon: 18.06 },
    { lat: 59.34, lon: 18.08 },
  ],
};

function latestMap() {
  return fake.FakeMap.instances.at(-1)!;
}

describe('FleetMapInner across a theme switch', () => {
  beforeEach(() => {
    fake.FakeMap.instances.length = 0;
    fake.theme.current = 'light';
  });

  it.each([
    ['no overlay', null],
    ['an overlay drawn', OVERLAY],
  ])('waits for the new basemap to load before drawing, with %s', (_name, overlay) => {
    const view = render(<FleetMapInner vehicles={[]} overlay={overlay} showLegend={false} />);
    act(() => latestMap().finishLoading());
    const lightMap = latestMap();
    expect(lightMap.getSource('drill-track')).toBeDefined();

    // The flip builds a new instance whose style is still loading: anything
    // that reaches `addSource` now throws, and the error boundary takes the route.
    fake.theme.current = 'dark';
    expect(() =>
      view.rerender(<FleetMapInner vehicles={[]} overlay={overlay} showLegend={false} />)
    ).not.toThrow();
    const darkMap = latestMap();
    expect(darkMap).not.toBe(lightMap);
    expect(lightMap.removed).toBe(true);
    expect(darkMap.isStyleLoaded()).toBe(false);

    // Once it has loaded, the overlay is back on the new ground.
    act(() => darkMap.finishLoading());
    const track = darkMap.getSource('drill-track');
    expect(track).toBeDefined();
    expect(darkMap.getLayer('drill-points')).toBeDefined();
    expect(track?.data).toMatchObject(
      overlay ? { geometry: { type: 'LineString' } } : { features: [] }
    );
  });
});
