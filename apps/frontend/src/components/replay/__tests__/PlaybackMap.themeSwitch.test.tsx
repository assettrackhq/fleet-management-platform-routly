import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A stand-in for MapLibre: maps that load on demand, and markers that remember
 * which map they were added to and whether they were taken off it.
 */
const fake = vi.hoisted(() => {
  type Handler = () => void;
  class FakeMap {
    static instances: FakeMap[] = [];
    styleLoaded = false;
    removed = false;
    sources = new Map<string, { setData: (data: unknown) => void }>();
    handlers = new Map<string, Handler[]>();
    constructor() {
      FakeMap.instances.push(this);
    }
    addSource(id: string) {
      if (!this.styleLoaded) throw new Error('Style is not done loading.');
      this.sources.set(id, { setData: () => {} });
    }
    addLayer() {
      if (!this.styleLoaded) throw new Error('Style is not done loading.');
    }
    getSource(id: string) {
      return this.sources.get(id);
    }
    on(event: string, handler: Handler) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
      return this;
    }
    off() {
      return this;
    }
    finishLoading() {
      this.styleLoaded = true;
      for (const h of this.handlers.get('load') ?? []) h();
    }
    remove() {
      this.removed = true;
    }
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
    resize() {}
    redraw() {}
    easeTo() {}
    fitBounds() {}
  }
  class FakeMarker {
    static instances: FakeMarker[] = [];
    map: FakeMap | null = null;
    removed = false;
    lngLat: [number, number] = [0, 0];
    element: HTMLElement = document.createElement('div');
    constructor(options?: { element?: HTMLElement }) {
      if (options?.element) this.element = options.element;
      FakeMarker.instances.push(this);
    }
    setLngLat(lngLat: [number, number]) {
      this.lngLat = lngLat;
      return this;
    }
    setPopup = () => this;
    setRotation = () => this;
    getElement = () => this.element;
    addTo(map: FakeMap) {
      this.map = map;
      return this;
    }
    remove() {
      this.removed = true;
      return this;
    }
  }
  class FakePopup {
    setDOMContent() {
      return this;
    }
  }
  class FakeBounds {
    extend() {
      return this;
    }
  }
  return {
    FakeMap,
    FakeMarker,
    FakePopup,
    FakeBounds,
    theme: { current: 'light' as 'light' | 'dark' },
  };
});

vi.mock('maplibre-gl', () => ({
  Map: fake.FakeMap,
  Marker: fake.FakeMarker,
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

const { PlaybackMap } = await import('../PlaybackMap');

const track = [0, 1, 2, 3].map((i) => ({
  timestamp: `2026-10-14T08:0${i}:00.000Z`,
  lat: 59 + i / 100,
  lon: 18 + i / 100,
  speed: 30,
  course: 0,
}));

function latestMap() {
  return fake.FakeMap.instances.at(-1)!;
}

/** Markers on this map that are still shown: start, end and the vehicle. */
function markersOn(map: InstanceType<typeof fake.FakeMap>) {
  return fake.FakeMarker.instances.filter((m) => m.map === map && !m.removed);
}

function vehicleOn(map: InstanceType<typeof fake.FakeMap>) {
  return markersOn(map).find((m) => m.element.childElementCount > 0);
}

function ui(index: number, isPlaying: boolean) {
  return (
    <PlaybackMap
      track={track}
      currentIndex={index}
      currentPoint={track[index]}
      isPlaying={isPlaying}
      isFollowing={false}
    />
  );
}

describe('PlaybackMap across a theme switch', () => {
  beforeEach(() => {
    fake.FakeMap.instances.length = 0;
    fake.FakeMarker.instances.length = 0;
    fake.theme.current = 'light';
  });

  it('puts the pins and the vehicle back on the new map, playback stopped', () => {
    const view = render(ui(2, false));
    act(() => latestMap().finishLoading());
    const lightMap = latestMap();
    expect(markersOn(lightMap)).toHaveLength(3);

    fake.theme.current = 'dark';
    view.rerender(ui(2, false));
    const darkMap = latestMap();
    expect(darkMap).not.toBe(lightMap);
    expect(markersOn(lightMap)).toHaveLength(0);

    act(() => darkMap.finishLoading());
    expect(markersOn(darkMap)).toHaveLength(3);
    expect(vehicleOn(darkMap)?.lngLat).toEqual([track[2].lon, track[2].lat]);
  });

  it('keeps the vehicle where playback is when the switch lands mid-play', () => {
    const view = render(ui(1, true));
    act(() => latestMap().finishLoading());

    fake.theme.current = 'dark';
    view.rerender(ui(1, true));
    const darkMap = latestMap();
    // Playback keeps advancing while the new basemap loads.
    view.rerender(ui(2, true));
    expect(markersOn(darkMap)).toHaveLength(0);

    act(() => darkMap.finishLoading());
    expect(markersOn(darkMap)).toHaveLength(3);
    expect(vehicleOn(darkMap)?.lngLat).toEqual([track[2].lon, track[2].lat]);

    view.rerender(ui(3, true));
    expect(markersOn(darkMap)).toHaveLength(3);
    expect(vehicleOn(darkMap)?.lngLat).toEqual([track[3].lon, track[3].lat]);
  });
});
